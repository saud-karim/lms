import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AuthUser, RoleGroup } from './auth-user';

export const IS_PUBLIC = 'hessa:isPublic';
export const ROLES = 'hessa:roles';
export const ALLOW_PENDING_PASSWORD = 'hessa:allowPendingPassword';

/** Route needs no access token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Restrict a route to role groups (T/S/P). Routes without @Roles only require authentication. */
export const Roles = (...groups: RoleGroup[]) => SetMetadata(ROLES, groups);
/** Route stays usable while the user must still change their initial password (e.g. /auth/me, /auth/change-password). */
export const AllowPendingPasswordChange = () => SetMetadata(ALLOW_PENDING_PASSWORD, true);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!req.user) throw new Error('CurrentUser used on a public route');
  return req.user;
});
