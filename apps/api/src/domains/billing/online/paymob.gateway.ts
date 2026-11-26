import { Logger } from '@nestjs/common';
import { DomainError, Errors } from '../../../shared/errors/domain-error';
import { type CheckoutInput, type GatewayTransaction, type PaymentGateway, readTransaction } from './payment-gateway';
import { verifyPaymobHmac } from './paymob-hmac';
import { integrationIds, paymobConfig, returnUrl, webhookUrl } from './paymob.config';

/** Paymob Unified Checkout via the Intention API (test or live depending on the keys pasted in .env). */
export class PaymobGateway implements PaymentGateway {
  readonly provider = 'PAYMOB' as const;
  private readonly log = new Logger('PaymobGateway');

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async createCheckout(input: CheckoutInput): Promise<{ providerRef: string; checkoutUrl: string }> {
    const integrationId = integrationIds()[input.method];
    if (!integrationId) throw Errors.invalid('METHOD_NOT_CONFIGURED', 'طريقة الدفع دي مش متاحة دلوقتي');
    if (!paymobConfig.publicKey) throw Errors.invalid('PAYMENTS_NOT_CONFIGURED', 'الدفع الأونلاين مش متظبط');
    const [first, ...rest] = input.customer.name.trim().split(/\s+/);
    const res = await this.fetchImpl(`${paymobConfig.apiBase}/v1/intention/`, {
      method: 'POST',
      headers: { Authorization: `Token ${paymobConfig.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: input.amountPiastres,
        currency: 'EGP',
        payment_methods: [integrationId],
        items: [{ name: input.description.slice(0, 50), amount: input.amountPiastres, description: input.description, quantity: 1 }],
        billing_data: {
          first_name: first || 'NA', last_name: rest.join(' ') || 'NA', phone_number: input.customer.phone || 'NA', email: 'NA',
          apartment: 'NA', street: 'NA', building: 'NA', floor: 'NA', city: 'NA', state: 'NA', country: 'EG',
        },
        special_reference: input.intentId,
        notification_url: webhookUrl(),
        redirection_url: returnUrl(input.intentId),
      }),
    });
    if (!res.ok) {
      this.log.warn(`intention failed: HTTP ${res.status}`);
      throw new DomainError('PROVIDER_ERROR', 'بوابة الدفع مش بترد، جرّب كمان شوية', 502);
    }
    const data = (await res.json()) as { id?: string | number; client_secret?: string };
    if (!data.client_secret) throw new DomainError('PROVIDER_ERROR', 'رد غير متوقع من بوابة الدفع', 502);
    const url = `${paymobConfig.apiBase}/unifiedcheckout/?publicKey=${encodeURIComponent(paymobConfig.publicKey)}&clientSecret=${encodeURIComponent(data.client_secret)}`;
    return { providerRef: String(data.id ?? ''), checkoutUrl: url };
  }

  parseWebhook(body: unknown, hmac: string | undefined): GatewayTransaction | null {
    const obj = (body as { obj?: unknown } | null)?.obj;
    if (!verifyPaymobHmac(obj, hmac, paymobConfig.hmacSecret)) return null;
    return readTransaction(body);
  }
}
