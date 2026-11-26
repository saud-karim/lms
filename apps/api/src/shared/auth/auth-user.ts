import type { Role } from '@hessa/contracts';

/** The authenticated context. tenantId comes ONLY from the verified access token. */
export interface AuthUser {
  userId: string;
  tenantId: string;
  role: Role;
}

export interface AccessTokenPayload {
  sub: string;
  tid: string;
  role: Role;
}

/** Route role groups from contracts/routes.ts: T = OWNER|ASSISTANT, S = STUDENT, P = PARENT. */
export type RoleGroup = 'T' | 'S' | 'P';
export const ROLE_GROUPS: Record<RoleGroup, readonly Role[]> = {
  T: ['OWNER', 'ASSISTANT'],
  S: ['STUDENT'],
  P: ['PARENT'],
};

export const isTeacher = (u: AuthUser): boolean => u.role === 'OWNER' || u.role === 'ASSISTANT';
