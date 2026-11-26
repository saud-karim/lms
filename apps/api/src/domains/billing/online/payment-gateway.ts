import type { OnlineMethod } from '@hessa/contracts';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');

export interface CheckoutInput {
  intentId: string;
  amountPiastres: number;
  method: OnlineMethod;
  description: string;
  customer: { name: string; phone: string };
}

/** A settled transaction as reported by the provider's webhook, normalized. */
export interface GatewayTransaction {
  providerTxnId: string;
  /** Our PaymentIntent.id (Paymob: obj.order.merchant_order_id / special_reference). */
  intentId: string;
  amountPiastres: number;
  success: boolean;
  pending: boolean;
}

/** Port: an online payment provider. Adapters: PaymobGateway (real API), FakeGateway (dev sandbox). */
export interface PaymentGateway {
  readonly provider: 'PAYMOB' | 'FAKE';
  createCheckout(input: CheckoutInput): Promise<{ providerRef: string; checkoutUrl: string }>;
  /** Verifies the signature and returns the normalized transaction, or null when the signature is invalid. */
  parseWebhook(body: unknown, hmac: string | undefined): GatewayTransaction | null;
}

export function readTransaction(body: unknown): GatewayTransaction | null {
  const obj = (body as { obj?: Record<string, unknown> } | null)?.obj;
  if (!obj || typeof obj !== 'object') return null;
  const order = (obj.order ?? {}) as Record<string, unknown>;
  const intentId = order.merchant_order_id;
  if (obj.id === undefined || typeof intentId !== 'string' || typeof obj.amount_cents !== 'number') return null;
  // Amounts are piastres of EGP; a transaction in any other currency never settles an intent.
  if (obj.currency !== 'EGP') return null;
  return {
    providerTxnId: String(obj.id), intentId, amountPiastres: obj.amount_cents,
    success: obj.success === true, pending: obj.pending === true,
  };
}
