import type { PrismaService } from '../src/shared/prisma/prisma.service';
import { FakeGateway, fakeSignedCallback } from '../src/domains/billing/online/fake.gateway';
import { OnlinePaymentsService } from '../src/domains/billing/online/online-payments.service';
import { paymobHmac, verifyPaymobHmac } from '../src/domains/billing/online/paymob-hmac';
import { PaymobGateway } from '../src/domains/billing/online/paymob.gateway';
import { createPaymentGateway } from '../src/domains/billing/online/payment-gateway.factory';
import { DEV_HMAC_SECRET } from '../src/domains/billing/online/paymob.config';
import { buildServices, seedTwoTenants } from './harness';

describe('Online payments (PaymentGateway + webhook)', () => {
  async function setup() {
    const s = buildServices();
    const t = await seedTwoTenants(s.db);
    const online = new OnlinePaymentsService(s.db as unknown as PrismaService, s.users, s.tenancy, s.attendance, s.clock, new FakeGateway());
    const parent = await s.db.user.create({ data: { name: 'Parent A', phone: '01000000301', passwordHash: 'x' } });
    await s.db.membership.create({ data: { tenantId: t.A.tenantId, userId: parent.id, role: 'PARENT' } });
    await s.db.parentLink.create({ data: { tenantId: t.A.tenantId, parentId: parent.id, studentId: t.A.studentId } });
    const due = await s.db.due.create({ data: { tenantId: t.A.tenantId, studentId: t.A.studentId, label: 'اشتراك نوفمبر', amountPiastres: 20_000, dueAt: new Date(), paidAt: null } });
    return { ...s, t, online, parentId: parent.id as string, dueId: due.id as string };
  }
  const intentOf = async (db: ReturnType<typeof buildServices>['db'], id: string) => (await db.paymentIntent.findFirst({ where: { id } }))!;
  const sign = (intent: Record<string, unknown>, success = true) =>
    fakeSignedCallback({ id: String(intent.id), amountPiastres: Number(intent.amountPiastres), method: String(intent.method) }, success, new Date());

  it('Paymob HMAC: valid signature verifies, tampered payload or wrong secret does not', () => {
    const { hmac, payload } = fakeSignedCallback({ id: 'i1', amountPiastres: 5_000, method: 'CARD' }, true, new Date(), 'secret-1');
    expect(verifyPaymobHmac(payload.obj, hmac, 'secret-1')).toBe(true);
    expect(verifyPaymobHmac(payload.obj, hmac.toUpperCase(), 'secret-1')).toBe(true);
    expect(verifyPaymobHmac(payload.obj, hmac, 'secret-2')).toBe(false);
    expect(verifyPaymobHmac({ ...payload.obj, amount_cents: 1 }, hmac, 'secret-1')).toBe(false);
    expect(verifyPaymobHmac(payload.obj, undefined, 'secret-1')).toBe(false);
    // known-order check: the string is the 20 fields concatenated in lexicographic key order
    const obj = { amount_cents: 100, created_at: 'c', currency: 'EGP', error_occured: false, has_parent_transaction: false, id: 7, integration_id: 9, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: 5 }, owner: 3, pending: false, source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' }, success: true };
    const { createHmac } = jest.requireActual<typeof import('node:crypto')>('node:crypto');
    expect(paymobHmac(obj, 'k')).toBe(createHmac('sha512', 'k').update('100cEGPfalsefalse79truefalsefalsefalsetruefalse53false2346MasterCardcardtrue').digest('hex'));
  });

  it('webhook with an invalid HMAC is rejected and settles nothing', async () => {
    const { online, db, t, parentId, dueId } = await setup();
    const { intentId } = await online.startDueCheckout(t.A.tenantId, parentId, dueId, 'CARD');
    const { payload } = sign(await intentOf(db, intentId));
    await expect(online.handleWebhook(payload, 'deadbeef')).rejects.toMatchObject({ code: 'INVALID_SIGNATURE', status: 401 });
    expect((await intentOf(db, intentId)).status).toBe('PENDING');
    expect(await db.payment.count()).toBe(0);
  });

  it('parent pays a due online: due marked paid, Payment created, status PAID', async () => {
    const { online, db, t, parentId, dueId } = await setup();
    const start = await online.startDueCheckout(t.A.tenantId, parentId, dueId, 'VODAFONE_CASH');
    expect(start.checkoutUrl).toContain('/pay/sandbox?intent=');
    const { hmac, payload } = sign(await intentOf(db, start.intentId));
    await expect(online.handleWebhook(payload, hmac)).resolves.toEqual({ outcome: 'PAID' });
    const due = await db.due.findFirst({ where: { id: dueId } });
    expect(due?.paidAt).toBeInstanceOf(Date);
    const [p] = await db.payment.findMany({ where: { tenantId: t.A.tenantId } });
    expect(p).toMatchObject({ amountPiastres: 20_000, method: 'VODAFONE_CASH', status: 'PAID', studentId: t.A.studentId });
    expect(due?.paymentId).toBe(p.id);
    expect(await online.status(t.A.tenantId, parentId, start.intentId)).toMatchObject({ status: 'PAID', purpose: 'DUE', amountPiastres: 20_000 });
  });

  it('student top-up credits the wallet', async () => {
    const { online, db, billing, t } = await setup();
    const { intentId } = await online.startTopupCheckout(t.A.tenantId, t.A.studentId, { method: 'CARD', amountPiastres: 15_000 });
    const { hmac, payload } = sign(await intentOf(db, intentId));
    await online.handleWebhook(payload, hmac);
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(15_000);
    // Not revenue until spent: no Payment row for a top-up.
    expect(await db.payment.count({ where: { tenantId: t.A.tenantId, method: 'CARD' } })).toBe(0);
  });

  it('a webhook whose amount differs from the intent is rejected', async () => {
    const { online, db, billing, t } = await setup();
    const { intentId } = await online.startTopupCheckout(t.A.tenantId, t.A.studentId, { method: 'CARD', amountPiastres: 15_000 });
    const it = await intentOf(db, intentId);
    const { hmac, payload } = fakeSignedCallback({ id: intentId, amountPiastres: 1_500_000, method: 'CARD' }, true, new Date());
    await expect(online.handleWebhook(payload, hmac)).rejects.toMatchObject({ code: 'AMOUNT_MISMATCH', status: 400 });
    expect((await intentOf(db, it.id as string)).status).toBe('PENDING');
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(0);
  });

  it('a duplicate webhook is processed once', async () => {
    const { online, db, billing, t } = await setup();
    const { intentId } = await online.startTopupCheckout(t.A.tenantId, t.A.studentId, { method: 'FAWRY', amountPiastres: 10_000 });
    const { hmac, payload } = sign(await intentOf(db, intentId));
    expect(await online.handleWebhook(payload, hmac)).toEqual({ outcome: 'PAID' });
    expect(await online.handleWebhook(payload, hmac)).toEqual({ outcome: 'DUPLICATE' });
    const again = sign(await intentOf(db, intentId)); // a second, different successful txn for the same intent
    expect(await online.handleWebhook(again.payload, again.hmac)).toEqual({ outcome: 'DUPLICATE' });
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(10_000);
    expect(await db.walletTransaction.count()).toBe(1);
  });

  it('failed transaction marks the intent FAILED and credits nothing', async () => {
    const { online, db, billing, t } = await setup();
    const { intentId } = await online.startTopupCheckout(t.A.tenantId, t.A.studentId, { method: 'CARD', amountPiastres: 10_000 });
    const { hmac, payload } = sign(await intentOf(db, intentId), false);
    expect(await online.handleWebhook(payload, hmac)).toEqual({ outcome: 'FAILED' });
    expect((await online.status(t.A.tenantId, t.A.studentId, intentId)).status).toBe('FAILED');
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(0);
  });

  it('tenant isolation: tenant comes from the intent, other tenants cannot start, read or be credited', async () => {
    const { online, db, billing, t, parentId, dueId } = await setup();
    // a parent of tenant A cannot start a checkout for tenant B's due, nor from tenant B's context
    const dueB = await db.due.create({ data: { tenantId: t.B.tenantId, studentId: t.B.studentId, label: 'x', amountPiastres: 5_000, dueAt: new Date(), paidAt: null } });
    await expect(online.startDueCheckout(t.A.tenantId, parentId, dueB.id as string, 'CARD')).rejects.toMatchObject({ status: 404 });
    await expect(online.startDueCheckout(t.B.tenantId, parentId, dueId, 'CARD')).rejects.toMatchObject({ status: 404 });
    // a student of B cannot top up inside tenant A
    await expect(online.startTopupCheckout(t.A.tenantId, t.B.studentId, { method: 'CARD', amountPiastres: 5_000 })).rejects.toMatchObject({ status: 404 });

    const { intentId } = await online.startTopupCheckout(t.A.tenantId, t.A.studentId, { method: 'CARD', amountPiastres: 7_000 });
    await expect(online.status(t.B.tenantId, t.A.studentId, intentId)).rejects.toMatchObject({ status: 404 });
    await expect(online.status(t.A.tenantId, parentId, intentId)).rejects.toMatchObject({ status: 404 });
    const { hmac, payload } = sign(await intentOf(db, intentId));
    (payload.obj as Record<string, unknown>).tenantId = t.B.tenantId; // payload hints are ignored
    await online.handleWebhook(payload, hmac);
    expect((await billing.wallet(t.A.tenantId, t.A.studentId)).balancePiastres).toBe(7_000);
    expect((await billing.wallet(t.B.tenantId, t.B.studentId)).balancePiastres).toBe(0);
    expect(await db.payment.count({ where: { tenantId: t.B.tenantId } })).toBe(0);
  });

  it('PaymobGateway builds an Intention request and the unified checkout URL', async () => {
    const env = { ...process.env };
    Object.assign(process.env, { PAYMOB_SECRET_KEY: 'sk_test_x', PAYMOB_PUBLIC_KEY: 'pk_test_y', PAYMOB_INTEGRATION_IDS: 'card:11,wallet:22,kiosk:33', PUBLIC_API_URL: 'https://api.example.test' });
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ id: 'pi_1', client_secret: 'egy_csk_test_abc' }), { status: 201 });
    }) as unknown as typeof fetch;
    try {
      const out = await new PaymobGateway(fetchImpl).createCheckout({ intentId: 'int_1', amountPiastres: 20_000, method: 'VODAFONE_CASH', description: 'اشتراك', customer: { name: 'Parent A', phone: '01000000301' } });
      expect(out).toEqual({ providerRef: 'pi_1', checkoutUrl: 'https://accept.paymob.com/unifiedcheckout/?publicKey=pk_test_y&clientSecret=egy_csk_test_abc' });
      expect(calls[0].url).toBe('https://accept.paymob.com/v1/intention/');
      expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Token sk_test_x');
      const body = JSON.parse(String(calls[0].init.body));
      expect(body).toMatchObject({ amount: 20_000, currency: 'EGP', payment_methods: [22], special_reference: 'int_1', notification_url: 'https://api.example.test/api/v1/payments/paymob/webhook' });
    } finally {
      process.env = env;
    }
  });
  it('a signed webhook in a currency other than EGP is rejected and settles nothing', async () => {
    const { online, db, t, parentId, dueId } = await setup();
    const { intentId } = await online.startDueCheckout(t.A.tenantId, parentId, dueId, 'CARD');
    const { payload } = sign(await intentOf(db, intentId));
    expect(payload.obj.currency).toBe('EGP');
    const obj = { ...payload.obj, currency: 'USD' };
    await expect(online.handleWebhook({ ...payload, obj }, paymobHmac(obj, DEV_HMAC_SECRET))).rejects.toMatchObject({ status: 401 });
    expect((await db.due.findFirst({ where: { id: dueId } }))?.paidAt).toBeNull();
    expect(await db.payment.count({ where: { tenantId: t.A.tenantId } })).toBe(0);
  });

  describe('in production', () => {
    const env = { ...process.env };
    afterEach(() => { process.env = { ...env }; });
    const keys = { PAYMOB_SECRET_KEY: 'sk', PAYMOB_PUBLIC_KEY: 'pk', PAYMOB_HMAC_SECRET: 'hs' };

    it('refuses to boot the gateway unless Paymob is fully configured', () => {
      process.env.NODE_ENV = 'production';
      for (const k of Object.keys(keys)) delete process.env[k];
      expect(() => createPaymentGateway()).toThrow(/PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET/);
      Object.assign(process.env, { PAYMOB_SECRET_KEY: 'sk', PAYMOB_PUBLIC_KEY: 'pk' });
      expect(() => createPaymentGateway()).toThrow(/PAYMOB_HMAC_SECRET/);
      Object.assign(process.env, keys);
      expect(createPaymentGateway().provider).toBe('PAYMOB');
    });

    it('FakeGateway never accepts a webhook, even one signed with the dev secret', async () => {
      const { db, online, t, parentId, dueId } = await setup();
      const { intentId } = await online.startDueCheckout(t.A.tenantId, parentId, dueId, 'CARD');
      const { hmac, payload } = sign(await intentOf(db, intentId));
      expect(new FakeGateway().parseWebhook(payload, hmac)).not.toBeNull();
      process.env.NODE_ENV = 'production';
      expect(new FakeGateway().parseWebhook(payload, hmac)).toBeNull();
      await expect(online.handleWebhook(payload, hmac)).rejects.toMatchObject({ code: 'INVALID_SIGNATURE' });
    });
  });
});
