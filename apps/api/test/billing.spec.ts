import { PayDueRequest } from '@hessa/contracts';
import { Prisma } from '@prisma/client';
import { buildServices, seedTwoTenants } from './harness';

describe('BillingService', () => {
  async function setup() {
    const s = buildServices();
    const t = await seedTwoTenants(s.db);
    return { ...s, t };
  }

  it('redeeming a code credits the wallet and is single-use', async () => {
    const { billing, t, db } = await setup();
    const batch = await billing.createCodeBatch(t.A.tenantId, { courseId: t.A.courseId, count: 2, valuePiastres: 15_000 });
    const [code] = await db.accessCode.findMany({ where: { batchId: batch.id } });

    const wallet = await billing.redeemCode(t.A.tenantId, t.A.studentId, String(code.code).toLowerCase());
    expect(wallet.balancePiastres).toBe(15_000);
    expect(wallet.transactions).toHaveLength(1);

    await expect(billing.redeemCode(t.A.tenantId, t.A.studentId, String(code.code))).rejects.toMatchObject({ code: 'CODE_ALREADY_USED', status: 409 });
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(15_000);
    expect((await billing.listCodeBatches(t.A.tenantId))[0]).toMatchObject({ count: 2, used: 1 });
  });

  it('a code from tenant A cannot be redeemed in tenant B', async () => {
    const { billing, t, db } = await setup();
    const batch = await billing.createCodeBatch(t.A.tenantId, { courseId: t.A.courseId, count: 1, valuePiastres: 10_000 });
    const [code] = await db.accessCode.findMany({ where: { batchId: batch.id } });
    await expect(billing.redeemCode(t.B.tenantId, t.B.studentId, String(code.code))).rejects.toMatchObject({ status: 404 });
    expect((await billing.wallet(t.B.tenantId, t.B.studentId)).balancePiastres).toBe(0);
    expect(await db.accessCode.count({ where: { usedAt: { not: null } } })).toBe(0);
  });

  it('recording a payment updates the billing summary', async () => {
    const { billing, t } = await setup();
    const before = await billing.summary(t.A.tenantId);
    expect(before.monthRevenuePiastres).toBe(0);

    const payment = await billing.recordPayment(t.A.tenantId, { studentId: t.A.studentId, courseId: t.A.courseId, amountPiastres: 25_000, method: 'CASH' });
    expect(payment).toMatchObject({ studentName: 'Student A', courseTitle: 'Course A', amountPiastres: 25_000, status: 'PAID' });

    const after = await billing.summary(t.A.tenantId);
    expect(after.monthRevenuePiastres).toBe(25_000);
    expect(after.collectedPiastres).toBe(25_000);
    expect(after.byMethod).toEqual([{ method: 'CASH', amountPiastres: 25_000 }]);
    expect(after.monthly.at(-1)?.amountPiastres).toBe(25_000);
    expect(after.nextPayout.bankLast4).toBe('1234');
    expect((await billing.summary(t.B.tenantId)).monthRevenuePiastres).toBe(0);
  });

  it('rejects payments for students of another tenant', async () => {
    const { billing, t } = await setup();
    await expect(billing.recordPayment(t.A.tenantId, { studentId: t.B.studentId, amountPiastres: 100, method: 'CASH' })).rejects.toMatchObject({ status: 404 });
  });

  it('listPayments is tenant-isolated', async () => {
    const { billing, t } = await setup();
    await billing.recordPayment(t.A.tenantId, { studentId: t.A.studentId, amountPiastres: 1_000, method: 'CASH' });
    await billing.recordPayment(t.B.tenantId, { studentId: t.B.studentId, amountPiastres: 2_000, method: 'FAWRY' });
    const pageA = await billing.listPayments(t.A.tenantId, { page: 1, pageSize: 25 });
    expect(pageA.total).toBe(1);
    expect(pageA.items.every((p) => p.studentId === t.A.studentId)).toBe(true);
  });

  async function parentWithDue(db: Awaited<ReturnType<typeof setup>>['db'], t: Awaited<ReturnType<typeof setup>>['t'], amount = 20_000) {
    const parent = await db.user.create({ data: { name: 'Parent', phone: '01000000301', passwordHash: 'x' } });
    await db.membership.create({ data: { tenantId: t.A.tenantId, userId: parent.id, role: 'PARENT' } });
    await db.parentLink.create({ data: { tenantId: t.A.tenantId, parentId: parent.id, studentId: t.A.studentId } });
    const due = await db.due.create({ data: { tenantId: t.A.tenantId, studentId: t.A.studentId, label: 'اشتراك', amountPiastres: amount, dueAt: new Date(), paidAt: null } });
    return { parentId: parent.id as string, dueId: due.id as string };
  }
  const credit = (db: Awaited<ReturnType<typeof setup>>['db'], tenantId: string, studentId: string, amountPiastres: number) =>
    db.walletTransaction.create({ data: { tenantId, studentId, label: 'شحن', amountPiastres, at: new Date() } });

  it('a parent can pay only their own child’s due, once, from the wallet', async () => {
    const { billing, t, db } = await setup();
    const { parentId, dueId } = await parentWithDue(db, t);
    const otherDue = await db.due.create({ data: { tenantId: t.B.tenantId, studentId: t.B.studentId, label: 'x', amountPiastres: 1, dueAt: new Date(), paidAt: null } });
    await credit(db, t.A.tenantId, t.A.studentId, 50_000);

    await expect(billing.payDue(t.A.tenantId, parentId, otherDue.id as string, 'WALLET')).rejects.toMatchObject({ status: 404 });
    const p = await billing.payDue(t.A.tenantId, parentId, dueId, 'WALLET');
    expect(p).toMatchObject({ amountPiastres: 20_000, method: 'WALLET' });
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(30_000);
    await expect(billing.payDue(t.A.tenantId, parentId, dueId, 'WALLET')).rejects.toMatchObject({ code: 'DUE_ALREADY_PAID' });
  });

  it.each(['CASH', 'CARD', 'VODAFONE_CASH', 'FAWRY', 'CODE'])('a parent cannot settle a due with %s (no money moves)', async (method) => {
    const { billing, t, db } = await setup();
    const { parentId, dueId } = await parentWithDue(db, t);
    await expect(billing.payDue(t.A.tenantId, parentId, dueId, method)).rejects.toMatchObject({ code: 'METHOD_NOT_ALLOWED', status: 400 });
    expect((await db.due.findFirst({ where: { id: dueId } }))?.paidAt).toBeNull();
    expect(await db.payment.count({ where: { tenantId: t.A.tenantId } })).toBe(0);
  });

  it('PayDueRequest only accepts WALLET', () => {
    expect(PayDueRequest.safeParse({ method: 'WALLET' }).success).toBe(true);
    for (const method of ['CASH', 'CARD', 'FAWRY', 'VODAFONE_CASH', 'CODE']) expect(PayDueRequest.safeParse({ method }).success).toBe(false);
  });

  it('concurrent wallet payments cannot overspend the balance', async () => {
    const { billing, t, db } = await setup();
    const { parentId, dueId } = await parentWithDue(db, t, 20_000);
    const second = await db.due.create({ data: { tenantId: t.A.tenantId, studentId: t.A.studentId, label: 'شهر 2', amountPiastres: 20_000, dueAt: new Date(), paidAt: null } });
    await credit(db, t.A.tenantId, t.A.studentId, 30_000);

    const results = await Promise.allSettled([
      billing.payDue(t.A.tenantId, parentId, dueId, 'WALLET'),
      billing.payDue(t.A.tenantId, parentId, second.id as string, 'WALLET'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({ reason: { code: 'INSUFFICIENT_BALANCE' } });
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(10_000);
  });

  it('a serialization conflict while paying a due surfaces as 409', async () => {
    const { billing, t, db } = await setup();
    const { parentId, dueId } = await parentWithDue(db, t);
    await credit(db, t.A.tenantId, t.A.studentId, 50_000);
    const conflict = new Prisma.PrismaClientKnownRequestError('write conflict', { code: 'P2034', clientVersion: 'test' });
    (billing as unknown as { prisma: { $transaction: unknown } }).prisma = new Proxy(db, {
      get: (target, prop) => (prop === '$transaction' ? () => Promise.reject(conflict) : (target as Record<string | symbol, unknown>)[prop]),
    });
    await expect(billing.payDue(t.A.tenantId, parentId, dueId, 'WALLET')).rejects.toMatchObject({ code: 'PAYMENT_CONFLICT', status: 409 });
  });
});
