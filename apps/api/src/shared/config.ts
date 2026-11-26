const isProduction = (): boolean => process.env.NODE_ENV === 'production';

function secret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value) return value;
  if (isProduction()) throw new Error(`${name} is required in production`);
  return devFallback;
}

export const appConfig = {
  get isProduction(): boolean { return isProduction(); },
  get accessSecret(): string { return secret('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'); },
  get refreshSecret(): string { return secret('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'); },
  get webOrigin(): string { return process.env.WEB_ORIGIN ?? 'http://localhost:5173'; },
  get port(): number { return Number(process.env.PORT ?? 3000); },
  accessTtlSec: 15 * 60,
  refreshTtlDays: 30,
  refreshCookie: 'hessa_rt',
  refreshCookiePath: '/api/v1/auth',
};
