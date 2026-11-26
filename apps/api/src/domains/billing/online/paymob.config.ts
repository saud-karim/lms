import type { OnlineMethod } from '@hessa/contracts';
import { appConfig } from '../../../shared/config';

/** Dev-only HMAC secret used by FakeGateway and the sandbox page. Never used when PAYMOB_SECRET_KEY is set. */
export const DEV_HMAC_SECRET = 'dev-paymob-hmac-secret';

const KEY_OF: Record<OnlineMethod, string> = { CARD: 'card', VODAFONE_CASH: 'wallet', FAWRY: 'kiosk' };

/** PAYMOB_INTEGRATION_IDS="card:123,wallet:456,kiosk:789" */
export function integrationIds(raw = process.env.PAYMOB_INTEGRATION_IDS ?? ''): Partial<Record<OnlineMethod, number>> {
  const map = new Map(raw.split(',').map((p) => p.split(':').map((x) => x.trim())).filter((p) => p.length === 2) as [string, string][]);
  const out: Partial<Record<OnlineMethod, number>> = {};
  for (const [m, k] of Object.entries(KEY_OF) as [OnlineMethod, string][]) {
    const n = Number(map.get(k));
    if (Number.isInteger(n) && n > 0) out[m] = n;
  }
  return out;
}

export const paymobConfig = {
  get secretKey(): string { return process.env.PAYMOB_SECRET_KEY ?? ''; },
  get publicKey(): string { return process.env.PAYMOB_PUBLIC_KEY ?? ''; },
  get hmacSecret(): string { return process.env.PAYMOB_HMAC_SECRET ?? ''; },
  get apiBase(): string { return (process.env.PAYMOB_API_BASE ?? 'https://accept.paymob.com').replace(/\/$/, ''); },
  get publicApiUrl(): string { return (process.env.PUBLIC_API_URL ?? `http://localhost:${appConfig.port}`).replace(/\/$/, ''); },
  get webOrigin(): string { return appConfig.webOrigin.split(',')[0]!.replace(/\/$/, ''); },
  get enabled(): boolean { return !!process.env.PAYMOB_SECRET_KEY; },
};

export const webhookUrl = () => `${paymobConfig.publicApiUrl}/api/v1/payments/paymob/webhook`;
export const returnUrl = (intentId: string) => `${paymobConfig.webOrigin}/pay/return?intent=${encodeURIComponent(intentId)}`;
