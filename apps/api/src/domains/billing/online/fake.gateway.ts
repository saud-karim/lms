import { randomBytes, randomInt } from 'node:crypto';
import { type CheckoutInput, type GatewayTransaction, type PaymentGateway, readTransaction } from './payment-gateway';
import { paymobHmac, verifyPaymobHmac } from './paymob-hmac';
import { appConfig } from '../../../shared/config';
import { DEV_HMAC_SECRET, paymobConfig } from './paymob.config';

/**
 * Dev adapter used when PAYMOB_SECRET_KEY is unset: the checkout URL is the web app's sandbox page
 * ("دفع تجريبي"), which posts a Paymob-shaped callback signed with DEV_HMAC_SECRET to the real webhook path.
 */
export class FakeGateway implements PaymentGateway {
  readonly provider = 'FAKE' as const;

  async createCheckout(input: CheckoutInput): Promise<{ providerRef: string; checkoutUrl: string }> {
    const providerRef = `fake_${randomBytes(6).toString('hex')}`;
    const q = new URLSearchParams({ intent: input.intentId, amount: String(input.amountPiastres), method: input.method });
    return { providerRef, checkoutUrl: `${paymobConfig.webOrigin}/pay/sandbox?${q.toString()}` };
  }

  /** Never accepts callbacks in production: the dev HMAC secret is public (it is in the source). */
  parseWebhook(body: unknown, hmac: string | undefined): GatewayTransaction | null {
    if (appConfig.isProduction) return null;
    if (!verifyPaymobHmac((body as { obj?: unknown } | null)?.obj, hmac, DEV_HMAC_SECRET)) return null;
    return readTransaction(body);
  }
}

/** Builds a callback shaped and signed exactly like Paymob's transaction-processed webhook (dev secret). */
export function fakeSignedCallback(
  intent: { id: string; amountPiastres: number; method: string },
  success: boolean,
  now: Date,
  secret = DEV_HMAC_SECRET,
): { hmac: string; payload: { type: string; obj: Record<string, unknown> } } {
  const card = intent.method === 'CARD';
  const kiosk = intent.method === 'FAWRY';
  const obj = {
    id: randomInt(100_000_000, 999_999_999),
    pending: false, amount_cents: intent.amountPiastres, success, is_auth: false, is_capture: false,
    is_standalone_payment: true, is_voided: false, is_refunded: false, is_3d_secure: card,
    integration_id: 0, has_parent_transaction: false, error_occured: !success, currency: 'EGP',
    created_at: now.toISOString(), owner: 0,
    order: { id: randomInt(10_000_000, 99_999_999), merchant_order_id: intent.id },
    source_data: { pan: card ? '2346' : kiosk ? '' : '01010101010', sub_type: card ? 'MasterCard' : kiosk ? 'AGGREGATOR' : 'WALLET', type: card ? 'card' : kiosk ? 'aggregator' : 'wallet' },
  };
  return { hmac: paymobHmac(obj, secret), payload: { type: 'TRANSACTION', obj } };
}
