import { Injectable } from '@nestjs/common';
import type { StudentProfile, StudentRow, StudentsQuery } from '@hessa/contracts';
import { Clock } from '../../shared/clock';
import { paginate, PageResult, round1 } from '../../shared/page';
import { DAY_MS } from '../../shared/time';
import { AssessmentService, AttemptRef } from '../assessment/assessment.service';
import { HomeworkService, homeworkStatus } from '../assessment/homework/homework.service';
import { AttendanceService } from '../attendance/attendance.service';
import { BillingService } from '../billing/billing.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { UsersService } from '../identity/users/users.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { deriveStudentStatus } from './domain/student-status';

export interface StudentRecord { row: StudentRow; reason: string | null; joinedAt: Date }


/**
 * Read model of students across tenancy, attendance, assessment and billing (reporting domain).
 * Reads only through each domain's exported service; every call is tenant-scoped.
 */
@Injectable()
export class StudentRecordsService {
  constructor(
    private readonly tenancy: TenancyService,
    private readonly users: UsersService,
    private readonly attendance: AttendanceService,
    private readonly assessment: AssessmentService,
    private readonly billing: BillingService,
    private readonly enrollment: EnrollmentService,
    private readonly homework: HomeworkService,
    private readonly clock: Clock,
  ) {}

  async records(tenantId: string): Promise<StudentRecord[]> {
    const members = await this.tenancy.listStudents(tenantId);
    const ids = members.map((m) => m.userId);
    const [profiles, placements, tallies, attempts, homework, submissions, enrollments, overdue] = await Promise.all([
      this.users.profilesByIds(ids),
      this.attendance.placements(tenantId),
      this.attendance.tallyByStudent(tenantId),
      this.assessment.submittedAttempts(tenantId),
      this.homework.refs(tenantId),
      this.homework.submissions(tenantId),
      this.enrollment.allEnrollments(tenantId),
      this.billing.studentsWithOverdueDues(tenantId),
    ]);
    const now = this.clock.now();
    const submittedBy = new Map<string, Set<string>>();
    for (const s of submissions) {
      if (!submittedBy.has(s.studentId)) submittedBy.set(s.studentId, new Set());
      submittedBy.get(s.studentId)!.add(s.homeworkId);
    }
    const attemptsBy = groupBy(attempts, (a) => a.studentId);
    const coursesBy = new Map<string, Set<string>>();
    for (const e of enrollments) {
      if (!coursesBy.has(e.studentId)) coursesBy.set(e.studentId, new Set());
      coursesBy.get(e.studentId)!.add(e.courseId);
    }
    return members.map((m) => {
      const mine = attemptsBy.get(m.userId) ?? [];
      const avgScore = averagePct(mine);
      const t = tallies.get(m.userId);
      const attendanceRate = t && t.total > 0 ? round1((t.attended / t.total) * 100) : null;
      const { missing } = homeworkStatus(coursesBy.get(m.userId) ?? new Set(), homework, submittedBy.get(m.userId) ?? new Set(), now);
      const hasOverdueDue = overdue.has(m.userId);
      const { status, reason } = deriveStudentStatus({ avgScore, attendanceRate, hasOverdueDue, missingHomework: missing });
      const profile = profiles.get(m.userId);
      const place = placements.get(m.userId);
      return {
        joinedAt: m.joinedAt,
        reason,
        row: {
          id: m.userId, name: profile?.name ?? '', phone: profile?.phone ?? '', code: m.studentCode,
          centerName: place?.centerName ?? null, groupName: place?.groupName ?? null,
          avgScore, attendanceRate, missingHomework: missing, paymentStatus: hasOverdueDue ? 'LATE' : 'PAID', status, active: m.active,
        },
      };
    });
  }

  async list(tenantId: string, q: StudentsQuery): Promise<PageResult<StudentRow>> {
    let rows = await this.records(tenantId);
    if (q.search) {
      const s = q.search.trim().toLowerCase();
      rows = rows.filter((r) => r.row.name.toLowerCase().includes(s) || r.row.phone.includes(s) || r.row.code.toLowerCase().includes(s));
    }
    if (q.centerId) {
      const placements = await this.attendance.placements(tenantId);
      rows = rows.filter((r) => placements.get(r.row.id)?.centerId === q.centerId);
    }
    if (q.status) rows = rows.filter((r) => r.row.status === q.status);
    return paginate(rows.map((r) => r.row), q.page, q.pageSize);
  }

  async profile(tenantId: string, studentId: string): Promise<StudentProfile> {
    await this.tenancy.getStudent(tenantId, studentId); // 404 for unknown / other-tenant ids
    const record = (await this.records(tenantId)).find((r) => r.row.id === studentId)!;
    const since = new Date(this.clock.now().getTime() - 60 * DAY_MS);
    const [parents, scores, history, payments] = await Promise.all([
      this.tenancy.parentsOf(tenantId, [studentId]),
      this.scores(tenantId, studentId),
      this.attendance.history(tenantId, studentId, since),
      this.billing.paymentsForStudent(tenantId, studentId),
    ]);
    const parent = parents.get(studentId) ?? null;
    const [member, placements] = await Promise.all([this.tenancy.getStudent(tenantId, studentId), this.attendance.placements(tenantId)]);
    return {
      parentId: parent?.id ?? null, grade: member.grade, groupId: placements.get(studentId)?.groupId ?? null,
      ...record.row,
      parentName: parent?.name ?? null, parentPhone: parent?.phone ?? null, joinedAt: record.joinedAt.toISOString(),
      scores,
      attendance: history.map((h) => ({ date: h.date.toISOString(), present: h.present })),
      payments: payments.map((p) => ({ id: p.id, amountPiastres: p.amountPiastres, method: p.method, paidAt: p.paidAt.toISOString() })),
    };
  }

  async scores(tenantId: string, studentId: string, limit = 10): Promise<{ label: string; score: number; max: number }[]> {
    const [attempts, exams] = await Promise.all([this.assessment.submittedAttempts(tenantId, studentId), this.assessment.examRefs(tenantId)]);
    const title = new Map(exams.map((e) => [e.id, e.title]));
    return attempts.slice(-limit).map((a) => ({ label: title.get(a.examId) ?? 'امتحان', score: a.score, max: a.max }));
  }
}

export function averagePct(attempts: AttemptRef[]): number | null {
  if (attempts.length === 0) return null;
  return round1(attempts.reduce((s, a) => s + (a.max > 0 ? (a.score / a.max) * 100 : 0), 0) / attempts.length);
}

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push(x);
  }
  return out;
}
