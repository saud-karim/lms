import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/clock';
import { appConfig } from '../../../shared/config';
import { DomainError, Errors } from '../../../shared/errors/domain-error';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { SmsSender } from '../../../shared/sms/sms-sender';
import { AuditService } from '../../audit/audit.service';
import { TenancyService } from '../../tenancy/tenancy.service';
import { UsersService } from '../users/users.service';

export const OTP_TTL_MS = 10 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60_000;

const hashCode = (userId: string, code: string): string =>
  createHmac('sha256', appConfig.refreshSecret).update(`otp:${userId}:${code}`).digest('hex');

const INVALID = () => Errors.invalid('OTP_INVALID', 'الكود غير صحيح أو انتهت صلاحيته');

/** Password reset by a 6-digit SMS code. Only the code's HMAC is stored; responses never reveal whether a phone exists. */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly sms: SmsSender,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** Silently does nothing for unknown phones and within the resend cooldown. */
  async requestCode(phone: string): Promise<void> {
    const user = await this.users.findByPhone(phone);
    if (!user) return;
    const now = this.clock.now();
    const recent = await this.prisma.passwordResetOtp.findFirst({
      where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS) } },
    });
    if (recent) return;
    // a new code supersedes older ones
    await this.prisma.passwordResetOtp.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: now } });
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.passwordResetOtp.create({
      data: { userId: user.id, codeHash: hashCode(user.id, code), expiresAt: new Date(now.getTime() + OTP_TTL_MS), attempts: 0, createdAt: now },
    });
    await this.sms.send(user.phone, `كود استعادة كلمة السر في حصّة: ${code} — صالح 10 دقايق. متشاركوش مع حد.`);
  }

  async reset(phone: string, code: string, newPassword: string): Promise<void> {
    const user = await this.users.findByPhone(phone);
    if (!user) throw INVALID();
    const now = this.clock.now();
    const otp = await this.prisma.passwordResetOtp.findFirst({ where: { userId: user.id, consumedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!otp || otp.expiresAt <= now) throw INVALID();
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new DomainError('OTP_TOO_MANY_ATTEMPTS', 'محاولات كتير غلط — اطلب كود جديد', 429);
    }
    const expected = Buffer.from(otp.codeHash, 'hex');
    const given = Buffer.from(hashCode(user.id, code), 'hex');
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      await this.prisma.passwordResetOtp.updateMany({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw INVALID();
    }
    const claimed = await this.prisma.passwordResetOtp.updateMany({ where: { id: otp.id, consumedAt: null }, data: { consumedAt: now } });
    if (claimed.count === 0) throw INVALID();
    await this.users.setPassword(user.id, newPassword);
    await this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } });
    const membership = await this.tenancy.primaryMembership(user.id);
    await this.audit.record({ tenantId: membership?.tenantId ?? null, actorId: user.id, action: 'auth.password_reset', targetType: 'user', targetId: user.id });
  }
}
