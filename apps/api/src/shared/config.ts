const isProduction = (): boolean => process.env.NODE_ENV === 'production';

/** Minimum secret length in production (HS256 keys should carry at least 256 bits). */
export const MIN_SECRET_LENGTH = 32;

export function secret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (isProduction()) {
    if (!value) throw new Error(`${name} is required in production`);
    if (value.length < MIN_SECRET_LENGTH || value === devFallback) throw new Error(`${name} must be at least ${MIN_SECRET_LENGTH} random characters in production`);
    return value;
  }
  return value || devFallback;
}

/**
 * Express 'trust proxy' from TRUST_PROXY: unset/empty = not set (req.ip is the socket peer), "true"/"false",
 * a hop count ("1" = one reverse proxy in front), or a comma-separated list of addresses/subnets ("loopback, 10.0.0.0/8").
 */
export function parseTrustProxy(raw: string | undefined): boolean | number | string | undefined {
  const v = raw?.trim();
  if (!v) return undefined;
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

export const appConfig = {
  get isProduction(): boolean { return isProduction(); },
  get accessSecret(): string { return secret('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'); },
  get refreshSecret(): string { return secret('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'); },
  get webOrigin(): string { return process.env.WEB_ORIGIN ?? 'http://localhost:5173'; },
  /** CORS / CSRF allowlist (WEB_ORIGIN is comma-separated). */
  get webOrigins(): string[] { return this.webOrigin.split(',').map((o) => o.trim()).filter(Boolean); },
  /** The only JWT algorithm the API signs or accepts. */
  jwtAlgorithm: 'HS256' as const,
  get port(): number { return Number(process.env.PORT ?? 3000); },
  get trustProxy(): boolean | number | string | undefined { return parseTrustProxy(process.env.TRUST_PROXY); },
  accessTtlSec: 15 * 60,
  refreshTtlDays: 30,
  refreshCookie: 'hessa_rt',
  refreshCookiePath: '/api/v1/auth',
};
