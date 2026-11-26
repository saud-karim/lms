import { http, HttpResponse, delay } from 'msw';
import { API_ROUTES, type Role, type SessionUser } from '@hessa/contracts';
import type { z } from 'zod';
import { API_BASE, type RouteKey } from '@/app/api/client';
import { USERS } from './db';

/* ---------- session (persisted per tab so a reload keeps you signed in, like the refresh cookie) ---------- */
const KEY = 'hessa-mock-session';
export type DemoRole = keyof typeof USERS;
const store = typeof sessionStorage !== 'undefined' ? sessionStorage : null;
let memSession: DemoRole | null = null;
export const getSession = (): DemoRole | null => (store ? (store.getItem(KEY) as DemoRole | null) : memSession);
export const setSession = (r: DemoRole | null) => { memSession = r; if (store) r ? store.setItem(KEY, r) : store.removeItem(KEY); };

export const err = (status: number, code: string, message: string) => HttpResponse.json({ code, message }, { status });
export const auth = (user: SessionUser) => HttpResponse.json({ accessToken: `mock.${roleKey(user.role)}.${Date.now()}`, user });
export const roleKey = (r: Role): DemoRole => (r === 'STUDENT' ? 'student' : r === 'PARENT' ? 'parent' : 'teacher');

export function who(request: Request): SessionUser | null {
  const m = /^Bearer mock\.(teacher|student|parent)\./.exec(request.headers.get('Authorization') ?? '');
  return m ? USERS[m[1] as DemoRole] : null;
}

type Ctx = { user: SessionUser; params: Record<string, string>; url: URL; body: <S extends z.ZodTypeAny>(s: S) => Promise<z.infer<S>> };
type Guard = 'T' | 'S' | 'P' | 'any';
class BadBody extends Error {}

export function on(key: RouteKey, guard: Guard, fn: (c: Ctx) => Response | Promise<Response>) {
  const [method, path] = API_ROUTES[key].split(' ') as [string, string];
  const resolver = async ({ request, params }: { request: Request; params: Record<string, unknown> }): Promise<Response> => {
    await delay(import.meta.env.MODE === 'test' ? 0 : 180 + Math.random() * 220);
    const user = who(request);
    if (!user) return err(401, 'UNAUTHENTICATED', 'لازم تدخل الأول');
    const ok = guard === 'any' || (guard === 'T' && (user.role === 'OWNER' || user.role === 'ASSISTANT')) || (guard === 'S' && user.role === 'STUDENT') || (guard === 'P' && user.role === 'PARENT');
    if (!ok) return err(403, 'FORBIDDEN', 'مش مسموحلك بالعملية دي');
    try {
      return await fn({
        user, params: params as Record<string, string>, url: new URL(request.url),
        body: async (s) => { const r = s.safeParse(await request.json().catch(() => ({}))); if (!r.success) throw new BadBody(r.error.issues[0]?.message); return r.data; },
      });
    } catch (e) {
      if (e instanceof BadBody) return err(400, 'VALIDATION', e.message || 'البيانات مش مظبوطة');
      throw e;
    }
  };
  const m = method.toLowerCase() as 'get' | 'post' | 'patch' | 'put' | 'delete';
  return http[m](API_BASE + path, resolver as unknown as AnyResolver);
}
type AnyResolver = Parameters<typeof http.get>[1];
export const raw = (key: RouteKey, fn: (info: { request: Request }) => Response | Promise<Response>) => {
  const [method, path] = API_ROUTES[key].split(' ') as [string, string];
  const r = async (info: { request: Request }) => { await delay(import.meta.env.MODE === 'test' ? 0 : 250); return fn(info); };
  return http[method.toLowerCase() as 'get' | 'post' | 'put' | 'delete'](API_BASE + path, r as unknown as AnyResolver);
};

