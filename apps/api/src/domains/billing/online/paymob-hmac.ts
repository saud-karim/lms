import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Paymob "transaction processed" callback HMAC (POST webhook, `?hmac=` query param):
 * HMAC-SHA512 (hex) over these values of `obj`, concatenated in this exact (lexicographic) order, no separator.
 * Booleans are stringified as "true"/"false". Source: developers.paymob.com → Webhook callbacks & HMAC → HMAC Transaction Callback.
 */
export const PAYMOB_HMAC_FIELDS = [
  'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id',
  'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner',
  'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success',
] as const;

function pick(obj: unknown, path: string): string {
  let v: unknown = obj;
  for (const k of path.split('.')) v = v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined;
  return v === undefined || v === null ? '' : String(v);
}

export function paymobHmac(obj: unknown, secret: string): string {
  return createHmac('sha512', secret).update(PAYMOB_HMAC_FIELDS.map((f) => pick(obj, f)).join('')).digest('hex');
}

export function verifyPaymobHmac(obj: unknown, hmac: string | undefined, secret: string): boolean {
  if (!hmac || !secret) return false;
  const expected = Buffer.from(paymobHmac(obj, secret), 'utf8');
  const given = Buffer.from(hmac.toLowerCase(), 'utf8');
  return expected.length === given.length && timingSafeEqual(expected, given);
}
