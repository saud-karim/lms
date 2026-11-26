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

  it('a parent can pay only their own child’s due, once', async () => {
    const { billing, t, db } = await setup();
    const parent = await db.user.create({ data: { name: 'Parent', phone: '01000000301', passwordHash: 'x' } });
    await db.membership.create({ data: { tenantId: t.A.tenantId, userId: parent.id, role: 'PARENT' } });
    await db.parentLink.create({ data: { tenantId: t.A.tenantId, parentId: parent.id, studentId: t.A.studentId } });
    const due = await db.due.create({ data: { tenantId: t.A.tenantId, studentId: t.A.studentId, label: 'اشتراك', amountPiastres: 20_000, dueAt: new Date(), paidAt: null } });
    const otherDue = await db.due.create({ data: { tenantId: t.B.tenantId, studentId: t.B.studentId, label: 'x', amountPiastres: 1, dueAt: new Date(), paidAt: null } });

    await expect(billing.payDue(t.A.tenantId, parent.id as string, otherDue.id as string, 'FAWRY')).rejects.toMatchObject({ status: 404 });
    const p = await billing.payDue(t.A.tenantId, parent.id as string, due.id as string, 'FAWRY');
    expect(p.amountPiastres).toBe(20_000);
    await expect(billing.payDue(t.A.tenantId, parent.id as string, due.id as string, 'FAWRY')).rejects.toMatchObject({ code: 'DUE_ALREADY_PAID' });
  });
});
