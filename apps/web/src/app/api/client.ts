import { API_ROUTES, ApiError, AuthResponse, TOTAL_COUNT_HEADER } from '@hessa/contracts';
import type { z } from 'zod';

export type RouteKey = keyof typeof API_ROUTES;
export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/$/, '');

export class HttpError extends Error {
  constructor(public status: number, public body: ApiError) {
    super(body.message);
  }
}

/** Access token lives in memory only; the refresh token is an httpOnly cookie set by the API. */
let accessToken: string | null = null;
const listeners = new Set<() => void>();
export const tokenStore = {
  get: () => accessToken,
  set: (t: string | null) => { accessToken = t; },
  /** Called when refresh fails: the session is gone. */
  onExpired: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); },
};

export function resolveRoute(key: RouteKey, params: Record<string, string> = {}): { method: string; path: string } {
  const [method, raw] = API_ROUTES[key].split(' ') as [string, string];
  const path = raw.replace(/:(\w+)/g, (_, k: string) => {
    const v = params[k];
    if (v === undefined) throw new Error(`Missing route param ${k} for ${key}`);
    return encodeURIComponent(v);
  });
  return { method, path };
}

type CallOpts<S extends z.ZodTypeAny> = {
  params?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  schema?: S;
  signal?: AbortSignal;
};

let refreshing: Promise<boolean> | null = null;
async function refreshOnce(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const { method, path } = resolveRoute('refresh');
      const res = await fetch(API_BASE + path, { method, credentials: 'include', headers: { 'X-Requested-With': 'fetch' } });
      if (!res.ok) return false;
      const data = AuthResponse.parse(await res.json());
      accessToken = data.accessToken;
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

async function send(key: RouteKey, o: CallOpts<z.ZodTypeAny>): Promise<Response> {
  const { method, path } = resolveRoute(key, o.params);
  const qs = o.query
    ? '?' + new URLSearchParams(Object.entries(o.query).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()
    : '';
  // X-Requested-With: the API requires it on cookie-authenticated refresh/logout (CSRF defence).
  const headers: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'fetch' };
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(API_BASE + path + (qs === '?' ? '' : qs), {
    method, headers, credentials: 'include', signal: o.signal,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
}

const AUTH_ROUTES: RouteKey[] = ['login', 'demoLogin', 'refresh', 'logout', 'paymobWebhook', 'sandboxCallback'];

/** Typed call against a contract route. Responses are validated with the contract schema. */
export async function api<S extends z.ZodTypeAny = z.ZodUnknown>(key: RouteKey, o: CallOpts<S> = {}): Promise<z.infer<S>> {
  let res = await send(key, o);
  if (res.status === 401 && !AUTH_ROUTES.includes(key)) {
    if (await refreshOnce()) res = await send(key, o);
    else { accessToken = null; listeners.forEach((fn) => fn()); }
  }
  if (!res.ok) {
    let body: ApiError = { code: 'HTTP_' + res.status, message: 'حصلت مشكلة، جرّب تاني' };
    try { body = ApiError.parse(await res.json()); } catch { /* keep default */ }
    throw new HttpError(res.status, body);
  }
  if (res.status === 204) return undefined as z.infer<S>;
  const json: unknown = await res.json();
  return o.schema ? o.schema.parse(json) : json;
}


/** List route with optional ?page&pageSize: returns the items plus the full size from X-Total-Count. */
export async function apiList<S extends z.ZodTypeAny>(key: RouteKey, o: CallOpts<S> & { schema: S }): Promise<{ items: z.infer<S>; total: number }> {
  let res = await send(key, o);
  if (res.status === 401) {
    if (await refreshOnce()) res = await send(key, o);
    else { accessToken = null; listeners.forEach((fn) => fn()); }
  }
  if (!res.ok) {
    let body: ApiError = { code: 'HTTP_' + res.status, message: 'حصلت مشكلة، جرّب تاني' };
    try { body = ApiError.parse(await res.json()); } catch { /* keep default */ }
    throw new HttpError(res.status, body);
  }
  const items = o.schema.parse(await res.json()) as z.infer<S>;
  const header = Number(res.headers.get(TOTAL_COUNT_HEADER));
  return { items, total: Number.isFinite(header) && res.headers.has(TOTAL_COUNT_HEADER) ? header : (items as unknown[]).length };
}
