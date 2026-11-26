import { Injectable } from '@nestjs/common';
import type { AttendanceRosterRow, Center, CenterRequest, Group, GroupRequest, SetAttendanceRequest } from '@hessa/contracts';
import type { Group as GroupRow } from '@prisma/client';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { cairoDateOnly, cairoHM } from '../../shared/time';
import { UsersService } from '../identity/users/users.service';
import { TenancyService } from '../tenancy/tenancy.service';

const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function formatSchedule(days: number[], startTime: string): string {
  const [h, m] = startTime.split(':').map(Number);
  const suffix = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const dayText = days.map((d) => DAY_NAMES[d] ?? '').join(' و');
  return `${dayText} ${h12}:${String(m).padStart(2, '0')}${suffix}`;
}

export interface Placement { groupId: string; groupName: string; centerId: string | null; centerName: string | null }
export interface AttendanceTally { attended: number; total: number }

/** Owns Center, Group, GroupMember and AttendanceRecord. */
@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenancy: TenancyService,
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  async listCenters(tenantId: string): Promise<Center[]> {
    const [centers, groups, members] = await Promise.all([
      this.prisma.center.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      this.prisma.group.findMany({ where: { tenantId } }),
      this.prisma.groupMember.findMany({ where: { tenantId } }),
    ]);
    const centerOfGroup = new Map(groups.map((g) => [g.id, g.centerId]));
    const studentsByCenter = new Map<string, Set<string>>();
    for (const m of members) {
      const c = centerOfGroup.get(m.groupId);
      if (!c) continue;
      if (!studentsByCenter.has(c)) studentsByCenter.set(c, new Set());
      studentsByCenter.get(c)!.add(m.studentId);
    }
    return centers.map((c) => ({ id: c.id, name: c.name, address: c.address, studentsCount: studentsByCenter.get(c.id)?.size ?? 0 }));
  }

  async listGroups(tenantId: string): Promise<Group[]> {
    const [groups, members] = await Promise.all([
      this.prisma.group.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      this.prisma.groupMember.findMany({ where: { tenantId } }),
    ]);
    const counts = new Map<string, number>();
    for (const m of members) counts.set(m.groupId, (counts.get(m.groupId) ?? 0) + 1);
    return groups.map((g) => ({
      id: g.id, centerId: g.centerId, name: g.name, schedule: formatSchedule(g.days, g.startTime), studentsCount: counts.get(g.id) ?? 0,
    }));
  }

  async createCenter(tenantId: string, dto: CenterRequest): Promise<Center> {
    const c = await this.prisma.center.create({ data: { tenantId, name: dto.name, address: dto.address, isOnline: false } });
    return { id: c.id, name: c.name, address: c.address, studentsCount: 0 };
  }

  async updateCenter(tenantId: string, id: string, dto: Partial<CenterRequest>): Promise<Center> {
    const updated = await this.prisma.center.updateMany({ where: { id, tenantId }, data: { name: dto.name, address: dto.address } });
    if (updated.count === 0) throw Errors.notFound('السنتر');
    const found = (await this.listCenters(tenantId)).find((c) => c.id === id);
    if (!found) throw Errors.notFound('السنتر');
    return found;
  }

  async createGroup(tenantId: string, dto: GroupRequest): Promise<Group> {
    if (dto.centerId) await this.requireCenter(tenantId, dto.centerId);
    const g = await this.prisma.group.create({
      data: { tenantId, centerId: dto.centerId, name: dto.name, grade: dto.grade, days: [...new Set(dto.days)].sort(), startTime: dto.startTime },
    });
    return { id: g.id, centerId: g.centerId, name: g.name, schedule: formatSchedule(g.days, g.startTime), studentsCount: 0 };
  }

  async updateGroup(tenantId: string, id: string, dto: Partial<GroupRequest>): Promise<Group> {
    await this.requireGroup(tenantId, id);
    if (dto.centerId) await this.requireCenter(tenantId, dto.centerId);
    await this.prisma.group.updateMany({
      where: { id, tenantId },
      data: {
        name: dto.name, grade: dto.grade, centerId: dto.centerId, startTime: dto.startTime,
        days: dto.days ? [...new Set(dto.days)].sort() : undefined,
      },
    });
    const found = (await this.listGroups(tenantId)).find((g) => g.id === id);
    if (!found) throw Errors.notFound('المجموعة');
    return found;
  }

  /** Group members with their attendance state on a Cairo date (null = not recorded). */
  async roster(tenantId: string, groupId: string, dateIso: string): Promise<AttendanceRosterRow[]> {
    await this.requireGroup(tenantId, groupId);
    const date = new Date(dateIso + 'T00:00:00Z');
    const [members, records] = await Promise.all([
      this.prisma.groupMember.findMany({ where: { tenantId, groupId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.attendanceRecord.findMany({ where: { tenantId, groupId, date } }),
    ]);
    const ids = members.map((m) => m.studentId);
    const [names, students] = await Promise.all([this.users.namesByIds(ids), this.tenancy.listStudents(tenantId)]);
    const code = new Map(students.map((s) => [s.userId, s.studentCode]));
    const present = new Map(records.map((r) => [r.studentId, r.present]));
    return ids.map((id) => ({ studentId: id, name: names.get(id) ?? '', code: code.get(id) ?? '', present: present.get(id) ?? null }));
  }

  /** Manual set/edit of one attendance record; returns the previous value for auditing. */
  async setAttendance(tenantId: string, dto: SetAttendanceRequest): Promise<{ row: AttendanceRosterRow; previous: boolean | null }> {
    await this.requireGroup(tenantId, dto.groupId);
    const member = await this.prisma.groupMember.findFirst({ where: { tenantId, groupId: dto.groupId, studentId: dto.studentId } });
    if (!member) throw Errors.conflict('NOT_IN_GROUP', 'الطالب غير مسجل في هذه المجموعة');
    const date = new Date(dto.date + 'T00:00:00Z');
    if (date.getTime() > cairoDateOnly(this.clock.now()).getTime()) throw Errors.invalid('FUTURE_DATE', 'مينفعش تسجل حضور ليوم لسه مجاش');
    const existing = await this.prisma.attendanceRecord.findFirst({ where: { tenantId, groupId: dto.groupId, studentId: dto.studentId, date } });
    if (existing) await this.prisma.attendanceRecord.updateMany({ where: { id: existing.id, tenantId }, data: { present: dto.present } });
    else await this.prisma.attendanceRecord.create({ data: { tenantId, groupId: dto.groupId, studentId: dto.studentId, date, present: dto.present } });
    const row = (await this.roster(tenantId, dto.groupId, dto.date)).find((r) => r.studentId === dto.studentId);
    if (!row) throw Errors.notFound('الطالب');
    return { row, previous: existing ? existing.present : null };
  }

  /** Moves the student to exactly one group (or none). */
  async setStudentGroup(tenantId: string, studentId: string, groupId: string | null): Promise<void> {
    if (groupId) await this.requireGroup(tenantId, groupId);
    await this.prisma.groupMember.deleteMany({ where: { tenantId, studentId, ...(groupId ? { groupId: { not: groupId } } : {}) } });
    if (groupId) await this.addToGroup(tenantId, groupId, studentId);
  }

  private async requireCenter(tenantId: string, id: string): Promise<void> {
    if (!(await this.prisma.center.findFirst({ where: { id, tenantId } }))) throw Errors.notFound('السنتر');
  }

  private async requireGroup(tenantId: string, groupId: string): Promise<GroupRow> {
    const group = await this.prisma.group.findFirst({ where: { id: groupId, tenantId } });
    if (!group) throw Errors.notFound('المجموعة');
    return group;
  }

  /** Marks the student present in the group for today's Cairo date (idempotent). */
  async scan(tenantId: string, input: { groupId: string; studentCode: string }): Promise<{ studentName: string; present: boolean }> {
    await this.requireGroup(tenantId, input.groupId);
    const student = await this.tenancy.findStudentByCode(tenantId, input.studentCode);
    if (!student) throw Errors.notFound('كود الطالب');
    const member = await this.prisma.groupMember.findFirst({ where: { tenantId, groupId: input.groupId, studentId: student.userId } });
    if (!member) throw Errors.conflict('NOT_IN_GROUP', 'الطالب غير مسجل في هذه المجموعة');
    const date = cairoDateOnly(this.clock.now());
    const existing = await this.prisma.attendanceRecord.findFirst({ where: { tenantId, groupId: input.groupId, studentId: student.userId, date } });
    if (existing) {
      if (!existing.present) await this.prisma.attendanceRecord.update({ where: { id: existing.id }, data: { present: true } });
    } else {
      await this.prisma.attendanceRecord.create({ data: { tenantId, groupId: input.groupId, studentId: student.userId, date, present: true } });
    }
    const names = await this.users.namesByIds([student.userId]);
    return { studentName: names.get(student.userId) ?? '', present: true };
  }

  async addToGroup(tenantId: string, groupId: string, studentId: string): Promise<Placement> {
    const group = await this.requireGroup(tenantId, groupId);
    const existing = await this.prisma.groupMember.findFirst({ where: { tenantId, groupId, studentId } });
    if (!existing) await this.prisma.groupMember.create({ data: { tenantId, groupId, studentId } });
    const center = group.centerId ? await this.prisma.center.findFirst({ where: { id: group.centerId, tenantId } }) : null;
    return { groupId: group.id, groupName: group.name, centerId: group.centerId, centerName: center?.name ?? null };
  }

  /** First group (and its center) of each student. */
  async placements(tenantId: string): Promise<Map<string, Placement>> {
    const [members, groups, centers] = await Promise.all([
      this.prisma.groupMember.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.group.findMany({ where: { tenantId } }),
      this.prisma.center.findMany({ where: { tenantId } }),
    ]);
    const groupById = new Map(groups.map((g) => [g.id, g]));
    const centerName = new Map(centers.map((c) => [c.id, c.name]));
    const out = new Map<string, Placement>();
    for (const m of members) {
      const g = groupById.get(m.groupId);
      if (!g || out.has(m.studentId)) continue;
      out.set(m.studentId, { groupId: g.id, groupName: g.name, centerId: g.centerId, centerName: g.centerId ? centerName.get(g.centerId) ?? null : null });
    }
    return out;
  }

  async centerNames(tenantId: string, ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.center.findMany({ where: { tenantId, id: { in: ids } } });
    return new Map(rows.map((c) => [c.id, c.name]));
  }

  async tallyByStudent(tenantId: string, since?: Date): Promise<Map<string, AttendanceTally>> {
    const rows = await this.prisma.attendanceRecord.findMany({ where: { tenantId, ...(since ? { date: { gte: since } } : {}) } });
    const out = new Map<string, AttendanceTally>();
    for (const r of rows) {
      const t = out.get(r.studentId) ?? { attended: 0, total: 0 };
      t.total += 1;
      if (r.present) t.attended += 1;
      out.set(r.studentId, t);
    }
    return out;
  }

  async history(tenantId: string, studentId: string, since?: Date): Promise<{ date: Date; present: boolean }[]> {
    const rows = await this.prisma.attendanceRecord.findMany({
      where: { tenantId, studentId, ...(since ? { date: { gte: since } } : {}) }, orderBy: { date: 'asc' },
    });
    return rows.map((r) => ({ date: r.date, present: r.present }));
  }

  /** Center sessions scheduled on the given Cairo weekday. */
  async sessionsOnWeekday(tenantId: string, weekday: number): Promise<{ groupName: string; centerName: string | null; startTime: string }[]> {
    const [groups, centers] = await Promise.all([
      this.prisma.group.findMany({ where: { tenantId } }),
      this.prisma.center.findMany({ where: { tenantId } }),
    ]);
    const centerName = new Map(centers.map((c) => [c.id, c.name]));
    return groups
      .filter((g) => g.days.includes(weekday))
      .map((g) => ({ groupName: g.name, centerName: g.centerId ? centerName.get(g.centerId) ?? null : null, startTime: g.startTime }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  nowHM(): string {
    return cairoHM(this.clock.now());
  }
}
