import { API_ROUTES, ApiError, CLIENT_HEADER, MOBILE_CLIENT, MobileAuthResponse, REFRESH_TOKEN_HEADER } from '@hessa/contracts';
import { z } from 'zod';

export { MobileAuthResponse };

export type RouteKey = keyof typeof API_ROUTES;

/**
 * Mobile session transport (see README "Required API changes"):
 * - every request carries `X-Client: mobile`;
 * - login/demo/refresh answer `{ accessToken, user, refreshToken }` (refresh token in the body, no cookie);
 * - refresh/logout take `{ refreshToken }` in the body;
 * - change-password takes the current refresh token in `X-Refresh-Token` so this session survives.
 * The refresh token is persisted in the OS keystore (expo-secure-store); the access token lives in memory only.
 */

export interface TokenStorage {
  getRefresh(): Promise<string | null>;
  setRefresh(token: string | null): Promise<void>;
}

export class HttpError extends Error {
  constructor(public status: number, public body: ApiError) {
    super(body.message);
  }
}

export const NETWORK_ERROR: ApiError = { code: 'NETWORK', message: 'مفيش اتصال بالسيرفر، اتأكد من النت وجرّب تاني' };
const DEFAULT_ERROR = (status: number): ApiError => ({ code: 'HTTP_' + status, message: 'حصلت مشكلة، جرّب تاني' });

export function resolveRoute(key: RouteKey, params: Record<string, string> = {}): { method: string; path: string } {
  const [method, raw] = API_ROUTES[key].split(' ') as [string, string];
  const path = raw.replace(/:(\w+)/g, (_, k: string) => {
    const v = params[k];
    if (v === undefined) throw new Error(`Missing route param ${k} for ${key}`);
    return encodeURIComponent(v);
  });
  return { method, path };
}

export type CallOpts<S extends z.ZodTypeAny> = {
  params?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  schema?: S;
  signal?: AbortSignal;
};

/** Routes that never trigger a refresh-and-retry on 401. */
const NO_RETRY: RouteKey[] = ['login', 'demoLogin', 'refresh', 'logout', 'forgotPassword', 'resetPassword'];

export function createApiClient(deps: { baseUrl: string; storage: TokenStorage; fetch?: typeof fetch }) {
  const baseUrl = deps.baseUrl.replace(/\/$/, '');
  const doFetch = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let accessToken: string | null = null;
  const expiredListeners = new Set<() => void>();
  let refreshing: Promise<MobileAuthResponse | null> | null = null;

  async function raw(key: RouteKey, o: CallOpts<z.ZodTypeAny>, extraHeaders: Record<string, string> = {}): Promise<Response> {
    const { method, path } = resolveRoute(key, o.params);
    const entries = Object.entries(o.query ?? {}).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]);
    const qs = entries.length ? '?' + new URLSearchParams(entries).toString() : '';
    const headers: Record<string, string> = { Accept: 'application/json', [CLIENT_HEADER]: MOBILE_CLIENT, ...extraHeaders };
    if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    try {
      return await doFetch(baseUrl + path + qs, {
        method, headers, signal: o.signal,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
      });
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') throw e;
      throw new HttpError(0, NETWORK_ERROR);
    }
  }

  async function toError(res: Response): Promise<HttpError> {
    let body = DEFAULT_ERROR(res.status);
    try { body = ApiError.parse(await res.json()); } catch { /* keep default */ }
    return new HttpError(res.status, body);
  }

  /** Accept a fresh session: keep the access token in memory, persist the rotated refresh token. */
  async function acceptSession(r: MobileAuthResponse): Promise<MobileAuthResponse> {
    accessToken = r.accessToken;
    await deps.storage.setRefresh(r.refreshToken);
    return r;
  }

  /** Single-flight: refresh tokens rotate, so concurrent 401s must share one refresh call. */
  function refresh(): Promise<MobileAuthResponse | null> {
    refreshing ??= (async () => {
      try {
        const stored = await deps.storage.getRefresh();
        if (!stored) return null;
        const res = await raw('refresh', { body: { refreshToken: stored } });
        if (!res.ok) {
          // Only a definitive rejection drops the stored token; a network blip keeps it for the next try.
          if (res.status === 401 || res.status === 403) await deps.storage.setRefresh(null);
          return null;
        }
        return await acceptSession(MobileAuthResponse.parse(await res.json()));
      } catch {
        return null;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  function expire() {
    accessToken = null;
    expiredListeners.forEach((fn) => fn());
  }

  async function api<S extends z.ZodTypeAny = z.ZodUnknown>(key: RouteKey, o: CallOpts<S> = {}, headers?: Record<string, string>): Promise<z.infer<S>> {
    let res = await raw(key, o, headers);
    if (res.status === 401 && !NO_RETRY.includes(key)) {
      if (await refresh()) res = await raw(key, o, headers);
      else { expire(); throw await toError(res); }
    }
    if (!res.ok) throw await toError(res);
    if (res.status === 204) return undefined as z.infer<S>;
    const text = await res.text();
    const json: unknown = text ? JSON.parse(text) : undefined;
    return o.schema ? o.schema.parse(json) : (json as z.infer<S>);
  }

  return {
    api,
    refresh,
    /** login / demo login: stores the session tokens. */
    async signIn(key: 'login' | 'demoLogin', body: unknown): Promise<MobileAuthResponse> {
      return acceptSession(await api(key, { body, schema: MobileAuthResponse }));
    },
    async signOut(): Promise<void> {
      const stored = await deps.storage.getRefresh();
      try { await api('logout', { body: { refreshToken: stored ?? undefined } }); } catch { /* dropped locally either way */ }
      accessToken = null;
      await deps.storage.setRefresh(null);
    },
    async changePassword(body: { oldPassword: string; newPassword: string }): Promise<void> {
      const stored = await deps.storage.getRefresh();
      await api('changePassword', { body }, stored ? { [REFRESH_TOKEN_HEADER]: stored } : {});
    },
    getAccessToken: () => accessToken,
    onExpired(fn: () => void) { expiredListeners.add(fn); return () => { expiredListeners.delete(fn); }; },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export function errorMessage(e: unknown): string {
  if (e instanceof HttpError) return e.body.message;
  return 'حصلت مشكلة، جرّب تاني';
}
