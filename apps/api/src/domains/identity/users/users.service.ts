import { Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import { Errors } from '../../../shared/errors/domain-error';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { generateTemporaryPassword, hashPassword, verifyPassword } from '../../../shared/security/password';

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_LOCK_MS = 15 * 60_000;

export interface UserProfile { id: string; name: string; phone: string }

/** Owns the global User record and credentials. Users are not tenant-owned; tenancy links them. */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByPhone(phone: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async checkPassword(user: User, password: string): Promise<boolean> {
    return verifyPassword(password, user.passwordHash);
  }

  /** Verifies the current password before storing the new hash. */
  async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    const user = await this.findById(userId);
    if (!user || !(await verifyPassword(oldPassword, user.passwordHash))) {
      throw Errors.invalid('WRONG_PASSWORD', 'كلمة السر الحالية مش صحيحة');
    }
    await this.setPassword(userId, newPassword);
  }

  /** Stores a new password hash; clears the first-login flag and any login lockout. */
  async setPassword(userId: string, newPassword: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, failedLoginCount: 0, lockedUntil: null },
    });
  }

  /**
   * Users are global (one phone, several academies), so one tenant may only rename an account that belongs to it alone;
   * otherwise tenant A would rewrite the name another academy sees.
   */
  async rename(userId: string, name: string): Promise<void> {
    const memberships = await this.prisma.membership.count({ where: { userId } });
    if (memberships > 1) throw Errors.conflict('USER_SHARED', 'الحساب ده مسجّل في أكتر من أكاديمية، ومينفعش يتغيّر اسمه من هنا');
    await this.prisma.user.update({ where: { id: userId }, data: { name } });
  }

  /** Counts a failed login; the LOGIN_MAX_FAILURES-th failure locks the phone for LOGIN_LOCK_MS. */
  async registerFailedLogin(user: User, now: Date): Promise<Date | null> {
    const failures = (user.failedLoginCount ?? 0) + 1;
    if (failures >= LOGIN_MAX_FAILURES) {
      const lockedUntil = new Date(now.getTime() + LOGIN_LOCK_MS);
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil } });
      return lockedUntil;
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: failures } });
    return null;
  }

  async clearFailedLogins(user: User): Promise<void> {
    if (!user.failedLoginCount && !user.lockedUntil) return;
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  }

  async profilesByIds(ids: string[]): Promise<Map<string, UserProfile>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids } } });
    return new Map(rows.map((u) => [u.id, { id: u.id, name: u.name, phone: u.phone }]));
  }

  async namesByIds(ids: string[]): Promise<Map<string, string>> {
    const profiles = await this.profilesByIds(ids);
    return new Map([...profiles].map(([id, p]) => [id, p.name]));
  }

  /**
   * Returns the existing user for the phone, or creates one with a random temporary password and
   * mustChangePassword=true. temporaryPassword is non-null only when the account was created now (shown once).
   */
  async findOrCreateWithTemporaryPassword(input: { name: string; phone: string }): Promise<{ user: User; temporaryPassword: string | null }> {
    const existing = await this.findByPhone(input.phone);
    if (existing) return { user: existing, temporaryPassword: null };
    const temporaryPassword = generateTemporaryPassword();
    const user = await this.findOrCreate({ ...input, initialPassword: temporaryPassword, mustChangePassword: true });
    return { user, temporaryPassword };
  }

  /** Returns the existing user for the phone, or creates one with the given initial password. */
  async findOrCreate(input: { name: string; phone: string; initialPassword: string; mustChangePassword?: boolean }): Promise<User> {
    const existing = await this.findByPhone(input.phone);
    if (existing) return existing;
    return this.prisma.user.create({
      data: {
        name: input.name, phone: input.phone, passwordHash: await hashPassword(input.initialPassword),
        mustChangePassword: input.mustChangePassword ?? false, failedLoginCount: 0, lockedUntil: null,
      },
    });
  }
}
