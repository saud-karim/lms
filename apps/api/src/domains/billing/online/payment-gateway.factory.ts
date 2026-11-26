import { appConfig } from '../../../shared/config';
import { FakeGateway } from './fake.gateway';
import type { PaymentGateway } from './payment-gateway';
import { PaymobGateway } from './paymob.gateway';
import { paymobConfig } from './paymob.config';

const REQUIRED_IN_PRODUCTION = ['PAYMOB_SECRET_KEY', 'PAYMOB_PUBLIC_KEY', 'PAYMOB_HMAC_SECRET'] as const;

/**
 * Paymob when PAYMOB_SECRET_KEY is set, otherwise the local sandbox.
 * In production the sandbox is never used: boot fails unless Paymob is fully configured.
 */
export function createPaymentGateway(): PaymentGateway {
  if (appConfig.isProduction) {
    const missing = REQUIRED_IN_PRODUCTION.filter((k) => !process.env[k]);
    if (missing.length > 0) throw new Error(`Paymob is not configured: ${missing.join(', ')} required in production`);
  }
  return paymobConfig.enabled ? new PaymobGateway() : new FakeGateway();
}
