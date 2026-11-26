import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthResponse, type DemoLoginRequest, type LoginRequest, type Role, type SessionUser } from '@hessa/contracts';
import { api, tokenStore } from '@/app/api/client';

/** One restore per page load: refresh tokens rotate, so a second concurrent call (e.g. React StrictMode
 * running effects twice) would present an already-used token and the API would revoke the session. */
let restoring: Promise<AuthResponse> | null = null;
function restoreSession(): Promise<AuthResponse> {
  restoring ??= api('refresh', { schema: AuthResponse }).finally(() => { setTimeout(() => { restoring = null; }, 1000); });
  return restoring;
}

export type Area = 't' | 's' | 'p';
export const areaOf = (r: Role): Area => (r === 'STUDENT' ? 's' : r === 'PARENT' ? 'p' : 't');
export const homeOf = (u: SessionUser) => (u.role === 'PARENT' ? `/p/report/${u.children[0]?.id ?? ''}` : '/' + areaOf(u.role));

type AuthState = {
  status: 'loading' | 'anon' | 'authed';
  user: SessionUser | null;
  login: (b: LoginRequest) => Promise<SessionUser>;
  demo: (role: DemoLoginRequest['role']) => Promise<SessionUser>;
  logout: () => Promise<void>;
  /** Clears the first-login flag after the forced password change. */
  passwordChanged: () => void;
};
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');

  const accept = useCallback((r: AuthResponse) => {
    tokenStore.set(r.accessToken);
    qc.clear();
    setUser(r.user);
    setStatus('authed');
    return r.user;
  }, [qc]);

  useEffect(() => {
    let alive = true;
    // A page reload restores the session from the refresh cookie.
    restoreSession()
      .then((r) => { if (alive) accept(r); })
      .catch(() => { if (alive) setStatus('anon'); });
    const off = tokenStore.onExpired(() => { setUser(null); setStatus('anon'); });
    return () => { alive = false; off(); };
  }, [accept]);

  const value = useMemo<AuthState>(() => ({
    status,
    user,
    login: async (b) => accept(await api('login', { body: b, schema: AuthResponse })),
    demo: async (role) => accept(await api('demoLogin', { body: { role }, schema: AuthResponse })),
    logout: async () => {
      try { await api('logout'); } catch { /* the session is dropped locally either way */ }
      tokenStore.set(null);
      qc.clear();
      setUser(null);
      setStatus('anon');
    },
    passwordChanged: () => setUser((u) => (u ? { ...u, mustChangePassword: false } : u)),
  }), [status, user, accept, qc]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}

/** For pages inside a guarded tree: the user is always present there. */
export function useSessionUser(): SessionUser {
  const { user } = useAuth();
  if (!user) throw new Error('No session');
  return user;
}
