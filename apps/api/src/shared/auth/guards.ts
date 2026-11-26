import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@hessa/contracts';
import type { Request } from 'express';
import { appConfig } from '../config';
import { DomainError, Errors } from '../errors/domain-error';
import { AccessTokenPayload, AuthUser, ROLE_GROUPS, RoleGroup } from './auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOW_PENDING_PASSWORD, IS_PUBLIC, ROLES } from './decorators';

type AuthedRequest = Request & { user?: AuthUser };

/** Global guard: verifies `Authorization: Bearer <access JWT>` unless the route is @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw Errors.unauthorized();
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, { secret: appConfig.accessSecret, algorithms: [appConfig.jwtAlgorithm] });
    } catch {
      throw Errors.unauthorized('TOKEN_INVALID', 'انتهت الجلسة، سجّل الدخول مرة أخرى');
    }
    const role = Role.safeParse(payload.role);
    if (!payload.sub || !payload.tid || !role.success) throw Errors.unauthorized('TOKEN_INVALID', 'رمز دخول غير صالح');
    req.user = { userId: payload.sub, tenantId: payload.tid, role: role.data };
    return true;
  }
}

/** Global guard: enforces @Roles('T' | 'S' | 'P'). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const groups = this.reflector.getAllAndOverride<RoleGroup[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!groups || groups.length === 0) return true;
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user) throw Errors.unauthorized();
    if (!groups.some((g) => ROLE_GROUPS[g].includes(user.role))) throw Errors.forbidden('هذه العملية غير متاحة لدورك');
    return true;
  }
}

/**
 * Global guard (after JwtAuthGuard): while the user's mustChangePassword flag is set, only routes marked
 * @AllowPendingPasswordChange() (and @Public() ones such as /auth/refresh, /auth/logout) are reachable.
 * Read from the database on each request so it takes effect immediately after the password is changed.
 */
@Injectable()
export class PasswordChangeRequiredGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    if (this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_PASSWORD, targets)) return true;
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user) throw Errors.unauthorized();
    const row = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { mustChangePassword: true } });
    if (row?.mustChangePassword) {
      throw new DomainError('PASSWORD_CHANGE_REQUIRED', 'لازم تغيّر كلمة السر المؤقتة الأول', 403);
    }
    return true;
  }
}
