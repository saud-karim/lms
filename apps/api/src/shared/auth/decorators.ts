import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AuthUser, RoleGroup } from './auth-user';

export const IS_PUBLIC = 'hessa:isPublic';
export const ROLES = 'hessa:roles';

/** Route needs no access token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Restrict a route to role groups (T/S/P). Routes without @Roles only require authentication. */
export const Roles = (...groups: RoleGroup[]) => SetMetadata(ROLES, groups);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!req.user) throw new Error('CurrentUser used on a public route');
  return req.user;
});
