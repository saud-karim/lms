import { createHmac, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthResponse, DemoLoginRequest, LoginRequest, Role, SessionUser } from '@hessa/contracts';
import { AccessTokenPayload, AuthUser } from '../../shared/auth/auth-user';
import { Clock } from '../../shared/clock';
import { appConfig } from '../../shared/config';
import { DomainError, Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { DAY_MS } from '../../shared/time';
import { TenancyService } from '../tenancy/tenancy.service';
import { UsersService } from './users/users.service';

/** Phones of the seeded demo accounts (prisma/seed.ts). */
export const DEMO_PHONES: Record<DemoLoginRequest['role'], string> = {
  teacher: '01000000001',
  student: '01000000002',
  parent: '01000000003',
};

export interface IssuedSession { response: AuthResponse; refreshToken: string }

/** Refresh tokens are random 384-bit values; only their HMAC-SHA256 (keyed by JWT_REFRESH_SECRET) is stored. */
export const hashRefreshToken = (raw: string): string => createHmac('sha256', appConfig.refreshSecret).update(raw).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly clock: Clock,
  ) {}

  /** Per-phone lockout: LOGIN_MAX_FAILURES wrong passwords lock the account for LOGIN_LOCK_MS (IP throttling is separate). */
  async login(dto: LoginRequest): Promise<IssuedSession> {
    const now = this.clock.now();
    const user = await this.users.findByPhone(dto.phone);
    if (user?.lockedUntil && user.lockedUntil > now) throw lockedError(user.lockedUntil, now);
    if (!user || !(await this.users.checkPassword(user, dto.password))) {
      if (user) {
        const lockedUntil = await this.users.registerFailedLogin(user, now);
        if (lockedUntil) throw lockedError(lockedUntil, now);
      }
      throw new DomainError('INVALID_CREDENTIALS', 'رقم الموبايل أو كلمة المرور غير صحيحة', 401);
    }
    await this.users.clearFailedLogins(user);
    return this.startSession(user.id);
  }

  /** Dev/demo only. Returns 404 in production so the route is indistinguishable from a missing one. */
  async demoLogin(dto: DemoLoginRequest): Promise<IssuedSession> {
    if (appConfig.isProduction) throw Errors.notFound('المسار');
    const user = await this.users.findByPhone(DEMO_PHONES[dto.role]);
    if (!user) throw new DomainError('DEMO_NOT_SEEDED', 'حسابات الديمو غير موجودة — شغّل db:seed', 404);
    return this.startSession(user.id);
  }

  /** Rotates the refresh token. Presenting an already-rotated token revokes all of the user's sessions. */
  async refresh(raw: string | undefined): Promise<IssuedSession> {
    if (!raw) throw Errors.unauthorized('NO_REFRESH_TOKEN', 'يلزم تسجيل الدخول');
    const now = this.clock.now();
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashRefreshToken(raw) } });
    if (!row) throw Errors.unauthorized('REFRESH_INVALID', 'يلزم تسجيل الدخول');
    if (row.revokedAt && !row.replacedById) throw Errors.unauthorized('REFRESH_REVOKED', 'انتهت الجلسة، سجّل الدخول مرة أخرى');
    if (row.revokedAt) {
      // a rotated token presented again means it leaked: end every session of the user
      await this.prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: now } });
      throw Errors.unauthorized('REFRESH_REUSED', 'تم إنهاء الجلسة لأسباب أمنية، سجّل الدخول مرة أخرى');
    }
    if (row.expiresAt <= now) throw Errors.unauthorized('REFRESH_EXPIRED', 'انتهت الجلسة، سجّل الدخول مرة أخرى');
    const claimed = await this.prisma.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: now } });
    if (claimed.count === 0) throw Errors.unauthorized('REFRESH_REUSED', 'تم إنهاء الجلسة لأسباب أمنية، سجّل الدخول مرة أخرى');
    const session = await this.startSession(row.userId, row.tenantId);
    await this.prisma.refreshToken.updateMany({ where: { id: row.id }, data: { replacedById: hashRefreshToken(session.refreshToken) } });
    return session;
  }

  async logout(raw: string | undefined): Promise<void> {
    if (!raw) return;
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: hashRefreshToken(raw), revokedAt: null }, data: { revokedAt: this.clock.now() } });
  }

  /** Changes the password and revokes every other refresh token of the user; the presenting session stays valid. */
  async changePassword(userId: string, currentRaw: string | undefined, oldPassword: string, newPassword: string): Promise<void> {
    await this.users.changePassword(userId, oldPassword, newPassword);
    const keep = currentRaw ? hashRefreshToken(currentRaw) : undefined;
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(keep ? { tokenHash: { not: keep } } : {}) },
      data: { revokedAt: this.clock.now() },
    });
  }

  async me(user: AuthUser): Promise<SessionUser> {
    return this.sessionUser(user.userId, user.tenantId);
  }

  private async startSession(userId: string, tenantId?: string): Promise<IssuedSession> {
    const membership = tenantId ? await this.tenancy.getMembership(tenantId, userId) : await this.tenancy.primaryMembership(userId);
    if (!membership) throw Errors.forbidden('الحساب غير مرتبط بأي أكاديمية');
    if (membership.deactivatedAt) throw new DomainError('ACCOUNT_DEACTIVATED', 'الحساب ده موقوف في الأكاديمية — كلّم المدرس', 403);
    const role = membership.role as Role;
    const payload: AccessTokenPayload = { sub: userId, tid: membership.tenantId, role };
    const accessToken = await this.jwt.signAsync(payload, { secret: appConfig.accessSecret, expiresIn: appConfig.accessTtlSec, algorithm: appConfig.jwtAlgorithm });
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        tenantId: membership.tenantId, userId, tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(this.clock.now().getTime() + appConfig.refreshTtlDays * DAY_MS),
      },
    });
    return { refreshToken, response: { accessToken, user: await this.sessionUser(userId, membership.tenantId) } };
  }

  private async sessionUser(userId: string, tenantId: string): Promise<SessionUser> {
    const [user, membership, tenant] = await Promise.all([
      this.users.findById(userId),
      this.tenancy.getMembership(tenantId, userId),
      this.tenancy.getTenant(tenantId),
    ]);
    if (!user || !membership) throw Errors.unauthorized();
    if (membership.deactivatedAt) throw new DomainError('ACCOUNT_DEACTIVATED', 'الحساب ده موقوف في الأكاديمية — كلّم المدرس', 403);
    const role = membership.role as Role;
    return {
      id: user.id, name: user.name, phone: user.phone, role,
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, brandColor: tenant.brandColor },
      children: role === 'PARENT' ? await this.tenancy.childrenOf(tenantId, userId) : [],
      mustChangePassword: user.mustChangePassword === true,
    };
  }
}

function lockedError(until: Date, now: Date): DomainError {
  const minutes = Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 60_000));
  return new DomainError('ACCOUNT_LOCKED', `محاولات دخول غلط كتير — الحساب مقفول مؤقتًا، جرّب تاني بعد ${minutes} دقيقة`, 429, { retryAfterSec: minutes * 60 });
}
