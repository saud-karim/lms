import { HttpResponse } from 'msw';
import { SandboxCompleteRequest, StartDueCheckoutRequest, StartTopupRequest, type OnlineMethod, type PaymentIntentStatus } from '@hessa/contracts';
import { db } from './db';
import { err, on, raw } from './handler-kit';

/* Mirrors apps/api online payments (FakeGateway): start → /pay/sandbox → signed callback → webhook → status. */
type MockIntent = PaymentIntentStatus & { refId: string; ownerId: string };
const intents = new Map<string, MockIntent>();
const MOCK_HMAC = 'mock-hmac';
const origin = () => (typeof location !== 'undefined' ? location.origin : 'http://localhost:5173');
const checkoutUrl = (it: MockIntent) => `${origin()}/pay/sandbox?${new URLSearchParams({ intent: it.id, amount: String(it.amountPiastres), method: it.method }).toString()}`;
const create = (purpose: MockIntent['purpose'], refId: string, ownerId: string, amountPiastres: number, method: OnlineMethod) => {
  const it: MockIntent = { id: 'pi_' + Date.now().toString(36) + intents.size, purpose, status: 'PENDING', amountPiastres, method, paidAt: null, refId, ownerId };
  intents.set(it.id, it);
  return HttpResponse.json({ intentId: it.id, checkoutUrl: checkoutUrl(it) }, { status: 201 });
};
const idFromUrl = (request: Request) => decodeURIComponent(new URL(request.url).pathname.split('/').pop() ?? '');

export const paymentHandlers = [
  on('startDueCheckout', 'P', async ({ params, user, body }) => {
    const d = db.current.dues.find((x) => x.id === params.id);
    if (!d || !user.children.some((k) => k.id === d.childId)) return err(404, 'NOT_FOUND', 'المصاريف دي مش موجودة');
    const { method } = await body(StartDueCheckoutRequest);
    return create('DUE', d.id, user.id, d.amountPiastres, method);
  }),
  on('startTopupCheckout', 'S', async ({ user, body }) => {
    const b = await body(StartTopupRequest);
    return create('WALLET_TOPUP', user.id, user.id, b.amountPiastres, b.method);
  }),
  on('paymentIntentStatus', 'any', ({ params, user }) => {
    const it = intents.get(params.id ?? '');
    if (!it || it.ownerId !== user.id) return err(404, 'NOT_FOUND', 'عملية الدفع غير موجود');
    const { refId: _r, ownerId: _o, ...out } = it;
    return HttpResponse.json(out);
  }),
  raw('sandboxCallback', async ({ request }) => {
    const it = intents.get(idFromUrl(request));
    const b = SandboxCompleteRequest.safeParse(await request.json().catch(() => ({})));
    if (!it || !b.success) return err(404, 'NOT_FOUND', 'عملية الدفع غير موجود');
    return HttpResponse.json({ hmac: MOCK_HMAC, payload: { type: 'TRANSACTION', obj: { id: Date.now(), amount_cents: it.amountPiastres, success: b.data.success, pending: false, order: { merchant_order_id: it.id } } } });
  }),
  raw('paymobWebhook', async ({ request }) => {
    if (new URL(request.url).searchParams.get('hmac') !== MOCK_HMAC) return err(401, 'INVALID_SIGNATURE', 'توقيع غير صالح');
    const { obj } = (await request.json()) as { obj: { amount_cents: number; success: boolean; order: { merchant_order_id: string } } };
    const it = intents.get(obj.order.merchant_order_id);
    if (!it) return err(404, 'NOT_FOUND', 'عملية الدفع غير موجود');
    if (obj.amount_cents !== it.amountPiastres) return err(400, 'AMOUNT_MISMATCH', 'المبلغ لا يطابق عملية الدفع');
    if (it.status === 'PAID') return HttpResponse.json({ outcome: 'DUPLICATE' });
    if (!obj.success) { it.status = 'FAILED'; return HttpResponse.json({ outcome: 'FAILED' }); }
    it.status = 'PAID'; it.paidAt = new Date().toISOString();
    if (it.purpose === 'WALLET_TOPUP') {
      const w = db.current.wallet;
      w.balancePiastres += it.amountPiastres;
      w.transactions.unshift({ id: 'w' + Date.now(), label: 'شحن أونلاين', amountPiastres: it.amountPiastres, at: it.paidAt });
    } else {
      db.current.dues = db.current.dues.filter((x) => x.id !== it.refId);
    }
    return HttpResponse.json({ outcome: 'PAID' });
  }),
];
