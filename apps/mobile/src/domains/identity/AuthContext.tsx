import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { DemoLoginRequest, LoginRequest, Role, SessionUser } from '@hessa/contracts';
import { client } from '@/shared/api';
import type { MobileAuthResponse } from '@/shared/api/client';

export type Area = 't' | 's' | 'p';
export const areaOf = (r: Role): Area => (r === 'STUDENT' ? 's' : r === 'PARENT' ? 'p' : 't');

type AuthState = {
  status: 'loading' | 'anon' | 'authed';
  user: SessionUser | null;
  login: (b: LoginRequest) => Promise<SessionUser>;
  demo: (role: DemoLoginRequest['role']) => Promise<SessionUser>;
  logout: () => Promise<void>;
  /** After change-password the server clears mustChangePassword. */
  markPasswordChanged: () => void;
};
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');

  const accept = useCallback((r: MobileAuthResponse) => {
    qc.clear();
    setUser(r.user);
    setStatus('authed');
    return r.user;
  }, [qc]);

  useEffect(() => {
    let alive = true;
    // App start: restore the session from the refresh token in the keystore.
    client.refresh().then((r) => {
      if (!alive) return;
      if (r) accept(r); else setStatus('anon');
    });
    const off = client.onExpired(() => { qc.clear(); setUser(null); setStatus('anon'); });
    return () => { alive = false; off(); };
  }, [accept, qc]);

  const value = useMemo<AuthState>(() => ({
    status,
    user,
    login: async (b) => accept(await client.signIn('login', b)),
    demo: async (role) => accept(await client.signIn('demoLogin', { role })),
    logout: async () => {
      await client.signOut();
      qc.clear();
      setUser(null);
      setStatus('anon');
    },
    markPasswordChanged: () => setUser((u) => (u ? { ...u, mustChangePassword: false } : u)),
  }), [status, user, accept, qc]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}

export function useSessionUser(): SessionUser {
  const { user } = useAuth();
  if (!user) throw new Error('No session');
  return user;
}
