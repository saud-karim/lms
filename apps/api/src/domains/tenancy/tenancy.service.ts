import { Injectable } from '@nestjs/common';
import type { MemberRole, Membership, Tenant } from '@prisma/client';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UsersService } from '../identity/users/users.service';

export interface StudentMember { userId: string; studentCode: string; grade: string; joinedAt: Date; active: boolean }
export interface ChildRef { id: string; name: string; grade: string }

/** Owns Tenant, Membership(role) and ParentLink. Every query is scoped by the caller's tenantId. */
@Injectable()
export class TenancyService {
  constructor(private readonly prisma: PrismaService, private readonly users: UsersService) {}

  async getTenant(tenantId: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw Errors.notFound('الأكاديمية');
    return tenant;
  }

  /** The user's first membership (v1: one academy per login), preferring active ones. */
  async primaryMembership(userId: string): Promise<Membership | null> {
    return (await this.prisma.membership.findFirst({ where: { userId, deactivatedAt: null }, orderBy: { createdAt: 'asc' } }))
      ?? this.prisma.membership.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  /** Deactivated students keep their history but cannot sign in to this tenant. */
  async setStudentActive(tenantId: string, userId: string, active: boolean, now: Date): Promise<void> {
    await this.getStudent(tenantId, userId);
    await this.prisma.membership.updateMany({ where: { tenantId, userId, role: 'STUDENT' }, data: { deactivatedAt: active ? null : now } });
  }

  async setStudentGrade(tenantId: string, userId: string, grade: string): Promise<void> {
    await this.getStudent(tenantId, userId);
    await this.prisma.membership.updateMany({ where: { tenantId, userId, role: 'STUDENT' }, data: { grade } });
  }

  /** Removes the parent↔student link; the parent membership stays (it may have other children). */
  async unlinkParent(tenantId: string, parentId: string, studentId: string): Promise<void> {
    const removed = await this.prisma.parentLink.deleteMany({ where: { tenantId, parentId, studentId } });
    if (removed.count === 0) throw Errors.notFound('ولي الأمر');
  }

  getMembership(tenantId: string, userId: string): Promise<Membership | null> {
    return this.prisma.membership.findFirst({ where: { tenantId, userId } });
  }

  async listStudents(tenantId: string): Promise<StudentMember[]> {
    const rows = await this.prisma.membership.findMany({ where: { tenantId, role: 'STUDENT' }, orderBy: { createdAt: 'asc' } });
    return rows.map((m) => ({ userId: m.userId, studentCode: m.studentCode ?? '', grade: m.grade ?? '', joinedAt: m.createdAt, active: !m.deactivatedAt }));
  }

  async getStudent(tenantId: string, userId: string): Promise<StudentMember> {
    const m = await this.prisma.membership.findFirst({ where: { tenantId, userId, role: 'STUDENT' } });
    if (!m) throw Errors.notFound('الطالب');
    return { userId: m.userId, studentCode: m.studentCode ?? '', grade: m.grade ?? '', joinedAt: m.createdAt, active: !m.deactivatedAt };
  }

  async isStudent(tenantId: string, userId: string): Promise<boolean> {
    return (await this.prisma.membership.count({ where: { tenantId, userId, role: 'STUDENT' } })) > 0;
  }

  async findStudentByCode(tenantId: string, studentCode: string): Promise<StudentMember | null> {
    const m = await this.prisma.membership.findFirst({ where: { tenantId, studentCode: studentCode.trim().toUpperCase(), role: 'STUDENT' } });
    return m ? { userId: m.userId, studentCode: m.studentCode ?? '', grade: m.grade ?? '', joinedAt: m.createdAt, active: !m.deactivatedAt } : null;
  }

  /** Adds a STUDENT membership with the next sequential student code (H-1001, H-1002, …). */
  async addStudent(tenantId: string, userId: string, grade: string): Promise<StudentMember> {
    if (await this.getMembership(tenantId, userId)) throw Errors.conflict('ALREADY_MEMBER', 'الطالب مسجل بالفعل في الأكاديمية');
    const count = await this.prisma.membership.count({ where: { tenantId, role: 'STUDENT' } });
    const m = await this.prisma.membership.create({
      data: { tenantId, userId, role: 'STUDENT', grade, studentCode: `H-${1001 + count}` },
    });
    return { userId: m.userId, studentCode: m.studentCode ?? '', grade, joinedAt: m.createdAt, active: !m.deactivatedAt };
  }

  /** Ensures the parent has a PARENT membership and is linked to the student. */
  async linkParent(tenantId: string, parentId: string, studentId: string): Promise<void> {
    const membership = await this.getMembership(tenantId, parentId);
    if (!membership) {
      await this.prisma.membership.create({ data: { tenantId, userId: parentId, role: 'PARENT' satisfies MemberRole } });
    } else if (membership.role !== 'PARENT') {
      throw Errors.conflict('ROLE_CONFLICT', 'رقم ولي الأمر مسجل بدور آخر');
    }
    const link = await this.prisma.parentLink.findFirst({ where: { tenantId, parentId, studentId } });
    if (!link) await this.prisma.parentLink.create({ data: { tenantId, parentId, studentId } });
  }

  /** The academy owner (the teacher) — the default counterpart for student/parent messages. */
  async ownerOf(tenantId: string): Promise<string | null> {
    const m = await this.prisma.membership.findFirst({ where: { tenantId, role: 'OWNER' }, orderBy: { createdAt: 'asc' } });
    return m?.userId ?? null;
  }

  async rolesOf(tenantId: string, userIds: string[]): Promise<Map<string, MemberRole>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.prisma.membership.findMany({ where: { tenantId, userId: { in: userIds } } });
    return new Map(rows.map((m) => [m.userId, m.role]));
  }

  async isParentOf(tenantId: string, parentId: string, studentId: string): Promise<boolean> {
    return (await this.prisma.parentLink.count({ where: { tenantId, parentId, studentId } })) > 0;
  }

  async childrenOf(tenantId: string, parentId: string): Promise<ChildRef[]> {
    const links = await this.prisma.parentLink.findMany({ where: { tenantId, parentId }, orderBy: { createdAt: 'asc' } });
    const ids = links.map((l) => l.studentId);
    if (ids.length === 0) return [];
    const [names, members] = await Promise.all([
      this.users.namesByIds(ids),
      this.prisma.membership.findMany({ where: { tenantId, userId: { in: ids } } }),
    ]);
    const grade = new Map(members.map((m) => [m.userId, m.grade ?? '']));
    return ids.map((id) => ({ id, name: names.get(id) ?? '', grade: grade.get(id) ?? '' }));
  }

  /** Students and parents of the tenant whose name, phone or student code matches; parents list their children. */
  async searchStudentsAndParents(tenantId: string, search: string, take = 20): Promise<{ id: string; name: string; role: 'STUDENT' | 'PARENT'; detail: string }[]> {
    const members = await this.prisma.membership.findMany({ where: { tenantId, role: { in: ['STUDENT', 'PARENT'] } }, orderBy: { createdAt: 'asc' } });
    const links = await this.prisma.parentLink.findMany({ where: { tenantId } });
    const profiles = await this.users.profilesByIds([...new Set([...members.map((m) => m.userId), ...links.map((l) => l.studentId)])]);
    const q = search.trim().toLowerCase();
    const out: { id: string; name: string; role: 'STUDENT' | 'PARENT'; detail: string }[] = [];
    for (const m of members) {
      const p = profiles.get(m.userId);
      if (!p) continue;
      const children = m.role === 'PARENT' ? links.filter((l) => l.parentId === m.userId).map((l) => profiles.get(l.studentId)?.name ?? '').filter(Boolean) : [];
      const hay = [p.name, p.phone, m.studentCode ?? '', m.role === 'PARENT' ? 'ولي أمر' : 'طالب', ...children].join(' ').toLowerCase();
      if (q && !hay.includes(q)) continue;
      // With no search, keep room for both roles instead of the first 20 students.
      if (!q && out.filter((o) => o.role === m.role).length >= take / 2) continue;
      out.push(m.role === 'PARENT'
        ? { id: m.userId, name: p.name, role: 'PARENT', detail: children.length ? `ولي أمر ${children.join('، ')}` : 'ولي أمر' }
        : { id: m.userId, name: p.name, role: 'STUDENT', detail: m.studentCode ?? '' });
      if (out.length >= take) break;
    }
    return out;
  }

  /** Parent of each student (first linked parent), for student profiles. */
  async parentsOf(tenantId: string, studentIds: string[]): Promise<Map<string, { id: string; name: string; phone: string }>> {
    if (studentIds.length === 0) return new Map();
    const links = await this.prisma.parentLink.findMany({ where: { tenantId, studentId: { in: studentIds } } });
    const profiles = await this.users.profilesByIds(links.map((l) => l.parentId));
    const out = new Map<string, { id: string; name: string; phone: string }>();
    for (const l of links) {
      const p = profiles.get(l.parentId);
      if (p && !out.has(l.studentId)) out.set(l.studentId, { id: p.id, name: p.name, phone: p.phone });
    }
    return out;
  }
}
