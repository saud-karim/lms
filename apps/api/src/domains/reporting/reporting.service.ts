import { Injectable } from '@nestjs/common';
import type { Leaderboard, ParentWeekly, StudentHome, TeacherDashboard } from '@hessa/contracts';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { round1 } from '../../shared/page';
import { cairoHM, cairoParts, DAY_MS, startOfCairoDay } from '../../shared/time';
import { AssessmentService } from '../assessment/assessment.service';
import { AttendanceService } from '../attendance/attendance.service';
import { BillingService } from '../billing/billing.service';
import { CatalogService } from '../catalog/catalog.service';
import { CommunicationService } from '../communication/communication.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { LiveService } from '../live/live.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { HomeworkService, homeworkStatus } from '../assessment/homework/homework.service';
import { UsersService } from '../identity/users/users.service';
import { POINT_RULE_LABELS, rankStudents } from './domain/leaderboard';
import { StudentRecordsService } from './student-records.service';

/** Dashboards (read models only — no writes). */
@Injectable()
export class ReportingService {
  constructor(
    private readonly students: StudentRecordsService,
    private readonly tenancy: TenancyService,
    private readonly attendance: AttendanceService,
    private readonly assessment: AssessmentService,
    private readonly billing: BillingService,
    private readonly catalog: CatalogService,
    private readonly enrollment: EnrollmentService,
    private readonly live: LiveService,
    private readonly communication: CommunicationService,
    private readonly homework: HomeworkService,
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  async teacherDashboard(tenantId: string): Promise<TeacherDashboard> {
    const now = this.clock.now();
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const [records, summary, tallies, nextLive, liveToday, centerToday, exams, recent] = await Promise.all([
      this.students.records(tenantId),
      this.billing.summary(tenantId),
      this.attendance.tallyByStudent(tenantId, new Date(now.getTime() - 30 * DAY_MS)),
      this.live.nextUpcoming(tenantId),
      this.live.sessionsToday(tenantId),
      this.attendance.sessionsOnWeekday(tenantId, cairoParts(now).weekday),
      this.assessment.examRefs(tenantId),
      this.billing.listPayments(tenantId, { page: 1, pageSize: 5 }),
    ]);
    let attended = 0;
    let total = 0;
    for (const t of tallies.values()) { attended += t.attended; total += t.total; }
    const nowHM = cairoHM(now);
    const dayStart = startOfCairoDay(now);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const today: TeacherDashboard['today'] = [
      ...centerToday.map((c) => ({ time: c.startTime, title: c.groupName, subtitle: c.centerName ?? '', kind: 'CENTER' as const, done: c.startTime < nowHM })),
      ...liveToday.map((l) => ({ time: cairoHM(new Date(l.startsAt)), title: l.title, subtitle: l.audience, kind: 'LIVE' as const, done: l.status === 'ENDED' })),
      ...exams.filter((e) => e.closesAt >= dayStart && e.closesAt < dayEnd)
        .map((e) => ({ time: cairoHM(e.closesAt), title: e.title, subtitle: 'آخر موعد للتسليم', kind: 'DEADLINE' as const, done: e.closesAt <= now })),
    ].sort((a, b) => a.time.localeCompare(b.time));
    const last = summary.lastMonthRevenuePiastres;

    return {
      activeStudents: records.length,
      newStudentsThisWeek: records.filter((r) => r.joinedAt >= weekAgo).length,
      attendanceRate: total ? round1((attended / total) * 100) : 0,
      lateHomework: records.reduce((s, r) => s + r.row.missingHomework, 0),
      monthRevenuePiastres: summary.monthRevenuePiastres,
      revenueDeltaPct: last > 0 ? round1(((summary.monthRevenuePiastres - last) / last) * 100) : 0,
      revenueByMonth: summary.monthly,
      nextLive,
      today,
      atRisk: records.filter((r) => r.row.status === 'AT_RISK').slice(0, 6)
        .map((r) => ({ studentId: r.row.id, name: r.row.name, reason: r.reason ?? '', centerName: r.row.centerName })),
      recentPayments: recent.items.map((p) => ({
        id: p.id, studentName: p.studentName, courseTitle: p.courseTitle, amountPiastres: p.amountPiastres, method: p.method, paidAt: p.paidAt,
      })),
    };
  }

  async studentHome(tenantId: string, studentId: string): Promise<StudentHome> {
    const courseIds = await this.enrollment.courseIdsForStudent(tenantId, studentId);
    const [courses, lessonCourse, progress, exams, attempts, wallet, ranking, homework] = await Promise.all([
      this.catalog.coursesBrief(tenantId, courseIds),
      this.catalog.lessonCourseMap(tenantId, courseIds),
      this.enrollment.progressForStudent(tenantId, studentId),
      this.assessment.examRefs(tenantId),
      this.assessment.submittedAttempts(tenantId, studentId),
      this.billing.walletBalance(tenantId, studentId),
      this.ranking(tenantId),
      this.homework.listForStudent(tenantId, studentId),
    ]);
    const lessonsPerCourse = new Map<string, number>();
    for (const cid of lessonCourse.values()) lessonsPerCourse.set(cid, (lessonsPerCourse.get(cid) ?? 0) + 1);
    const completedPerCourse = new Map<string, number>();
    for (const p of progress) {
      const cid = lessonCourse.get(p.lessonId);
      if (cid && p.completed) completedPerCourse.set(cid, (completedPerCourse.get(cid) ?? 0) + 1);
    }
    const pct = (cid: string) => {
      const n = lessonsPerCourse.get(cid) ?? 0;
      return n ? round1(((completedPerCourse.get(cid) ?? 0) / n) * 100) : 0;
    };

    const resume = progress.find((p) => !p.completed && lessonCourse.has(p.lessonId));
    let continueLesson: StudentHome['continueLesson'] = null;
    if (resume) {
      const [info] = await this.catalog.lessonsInfo(tenantId, [resume.lessonId]);
      const course = courses.find((c) => c.id === info?.courseId);
      if (info && course) continueLesson = { lessonId: info.id, courseTitle: course.title, title: info.title, progressPct: resume.progressPct };
    }

    const submitted = new Set(attempts.map((a) => a.examId));
    const enrolled = new Set(courseIds);
    const next = exams
      .filter((e) => enrolled.has(e.courseId) && (e.status === 'OPEN' || e.status === 'SCHEDULED') && !submitted.has(e.id))
      .sort((a, b) => +a.opensAt - +b.opensAt)[0];
    const me = ranking.find((r) => r.studentId === studentId);
    const openFirst = [...homework].sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt));

    return {
      continueLesson,
      courses: courses.map((c) => ({ id: c.id, title: c.title, progressPct: pct(c.id), coverSymbol: c.coverSymbol, coverColor: c.coverColor })),
      nextExam: next ? { examId: next.id, title: next.title, opensAt: next.opensAt.toISOString(), durationMin: next.durationMin } : null,
      homework: openFirst.slice(0, 6).map((h) => ({ id: h.id, title: h.title, courseTitle: h.courseTitle, dueAt: h.dueAt, done: h.done })),
      rank: { position: me?.position ?? ranking.length, of: ranking.length, points: me?.points ?? 0 },
      walletBalancePiastres: wallet,
    };
  }

  async leaderboard(tenantId: string, studentId: string): Promise<Leaderboard> {
    const ranking = await this.ranking(tenantId);
    const me = ranking.find((r) => r.studentId === studentId);
    const shown = ranking.slice(0, 20);
    if (me && !shown.includes(me)) shown.push(me);
    const names = await this.users.namesByIds(shown.map((r) => r.studentId));
    return {
      me: { position: me?.position ?? ranking.length, points: me?.points ?? 0 },
      of: ranking.length,
      rows: shown.map((r) => ({ position: r.position, studentId: r.studentId, name: names.get(r.studentId) ?? '', points: r.points, me: r.studentId === studentId })),
      rules: POINT_RULE_LABELS,
    };
  }

  /** Tenant-wide ranking: exam answers + completed lessons + submitted homework. */
  private async ranking(tenantId: string) {
    const [members, attempts, completed, homework, submissions] = await Promise.all([
      this.tenancy.listStudents(tenantId),
      this.assessment.submittedAttempts(tenantId),
      this.enrollment.completedCountsByStudent(tenantId),
      this.homework.refs(tenantId),
      this.homework.submissions(tenantId),
    ]);
    const dueOf = new Map(homework.map((h) => [h.id, h.dueAt]));
    return rankStudents({
      studentIds: members.map((m) => m.userId),
      attempts,
      completedLessons: completed,
      homework: submissions.map((s) => ({ studentId: s.studentId, onTime: s.submittedAt <= (dueOf.get(s.homeworkId) ?? s.submittedAt) })),
    });
  }

  async parentWeekly(tenantId: string, parentId: string, childId: string): Promise<ParentWeekly> {
    if (!(await this.tenancy.isParentOf(tenantId, parentId, childId))) throw Errors.notFound('الطالب');
    const now = this.clock.now();
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const [children, history, scores, courseIds, homework, submissions, dues, note] = await Promise.all([
      this.tenancy.childrenOf(tenantId, parentId),
      this.attendance.history(tenantId, childId, weekAgo),
      this.students.scores(tenantId, childId, 5),
      this.enrollment.courseIdsForStudent(tenantId, childId),
      this.homework.refs(tenantId),
      this.homework.submissions(tenantId, childId),
      this.billing.unpaidDues(tenantId, [childId]),
      this.communication.latestTeacherNote(tenantId, parentId),
    ]);
    const child = children.find((c) => c.id === childId)!;
    const submitted = new Set(submissions.map((s) => s.homeworkId));
    const { relevant } = homeworkStatus(new Set(courseIds), homework, submitted, now);
    const due = relevant.filter((h) => h.dueAt < now || submitted.has(h.id));
    return {
      child,
      attendance: { attended: history.filter((h) => h.present).length, total: history.length },
      scores,
      homework: { done: due.filter((h) => submitted.has(h.id)).length, total: due.length },
      teacherNote: note,
      dues: dues.map((d) => ({ id: d.id, label: d.label, amountPiastres: d.amountPiastres, dueAt: d.dueAt.toISOString() })),
    };
  }
}
