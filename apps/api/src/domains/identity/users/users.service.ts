import { Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import { Errors } from '../../../shared/errors/domain-error';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { hashPassword, verifyPassword } from '../../../shared/security/password';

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
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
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

  /** Returns the existing user for the phone, or creates one with the given initial password. */
  async findOrCreate(input: { name: string; phone: string; initialPassword: string }): Promise<User> {
    const existing = await this.findByPhone(input.phone);
    if (existing) return existing;
    return this.prisma.user.create({
      data: { name: input.name, phone: input.phone, passwordHash: await hashPassword(input.initialPassword) },
    });
  }
}
