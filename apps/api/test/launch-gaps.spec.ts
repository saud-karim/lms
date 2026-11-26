import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PasswordChangeRequiredGuard } from '../src/shared/auth/guards';
import { BillingController } from '../src/domains/billing/billing.controller';
import { AuthController } from '../src/domains/identity/auth.controller';
import type { AuthUser } from '../src/shared/auth/auth-user';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { hashPassword, verifyPassword } from '../src/shared/security/password';
import { SmsSender } from '../src/shared/sms/sms-sender';
import { AuditService } from '../src/domains/audit/audit.service';
import { AuthService } from '../src/domains/identity/auth.service';
import { PasswordResetService } from '../src/domains/identity/password-reset/password-reset.service';
import { StudentAdminService } from '../src/domains/identity/student-admin.service';
import { StudentOnboardingService } from '../src/domains/identity/student-onboarding.service';
import { buildServices, seedTwoTenants } from './harness';

class CapturingSms extends SmsSender {
  sent: { phone: string; text: string }[] = [];
  async send(phone: string, text: string): Promise<void> { this.sent.push({ phone, text }); }
  lastCode(): string { return /(\d{6})/.exec(this.sent[this.sent.length - 1]?.text ?? '')?.[1] ?? ''; }
}

async function setup() {
  const s = buildServices();
  const t = await seedTwoTenants(s.db);
  const prisma = s.db as unknown as PrismaService;
  const audit = new AuditService(prisma, s.users);
  const sms = new CapturingSms();
  const reset = new PasswordResetService(prisma, s.users, s.tenancy, sms, audit, s.clock);
  const auth = new AuthService(prisma, new JwtService(), s.users, s.tenancy, s.clock);
  const admin = new StudentAdminService(prisma, s.users, s.tenancy, s.attendance, audit, s.clock, sms);
  const onboarding = new StudentOnboardingService(s.users, s.tenancy, s.attendance, sms);
  const teacherA: AuthUser = { tenantId: t.A.tenantId, userId: t.A.teacherId, role: 'OWNER' };
  const studentPhoneA = '01000000201';
  await s.db.user.update({ where: { id: t.A.studentId }, data: { passwordHash: await hashPassword('secret-1') } });
  return { ...s, t, audit, sms, reset, auth, admin, onboarding, teacherA, studentPhoneA };
}

describe('password reset via OTP', () => {
  it('answers the same way for unknown phones and sends nothing (no enumeration)', async () => {
    const { reset, sms, db } = await setup();
    await expect(reset.requestCode('01099999999')).resolves.toBeUndefined();
    expect(sms.sent).toHaveLength(0);
    expect(await db.passwordResetOtp.count()).toBe(0);
    await expect(reset.reset('01099999999', '123456', 'new-pass')).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('stores only a hash, resets the password and revokes every session', async () => {
    const { reset, sms, db, t, studentPhoneA, auth, users } = await setup();
    await auth.login({ phone: studentPhoneA, password: 'secret-1' });
    await reset.requestCode(studentPhoneA);
    const code = sms.lastCode();
    expect(code).toMatch(/^\d{6}$/);
    const [otp] = await db.passwordResetOtp.findMany();
    expect(otp.codeHash).not.toContain(code);

    await reset.reset(studentPhoneA, code, 'brand-new');
    const user = await users.findById(t.A.studentId);
    expect(await verifyPassword('brand-new', user!.passwordHash)).toBe(true);
    expect(await db.refreshToken.count({ where: { userId: t.A.studentId, revokedAt: null } })).toBe(0);
    expect(await db.auditLog.count({ where: { action: 'auth.password_reset', tenantId: t.A.tenantId } })).toBe(1);
    // single use
    await expect(reset.reset(studentPhoneA, code, 'again-new')).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('expires after 10 minutes', async () => {
    const { reset, sms, clock, studentPhoneA } = await setup();
    await reset.requestCode(studentPhoneA);
    clock.advance(10 * 60_000 + 1);
    await expect(reset.reset(studentPhoneA, sms.lastCode(), 'brand-new')).rejects.toMatchObject({ code: 'OTP_INVALID' });
  });

  it('locks the code after 5 wrong attempts, even if the right code follows', async () => {
    const { reset, sms, studentPhoneA } = await setup();
    await reset.requestCode(studentPhoneA);
    const code = sms.lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) await expect(reset.reset(studentPhoneA, wrong, 'brand-new')).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(reset.reset(studentPhoneA, code, 'brand-new')).rejects.toMatchObject({ code: 'OTP_TOO_MANY_ATTEMPTS', status: 429 });
  });

  it('enforces a 60s resend cooldown; a new code supersedes the old one', async () => {
    const { reset, sms, clock, studentPhoneA } = await setup();
    await reset.requestCode(studentPhoneA);
    const first = sms.lastCode();
    await reset.requestCode(studentPhoneA);
    expect(sms.sent).toHaveLength(1);
    clock.advance(61_000);
    await reset.requestCode(studentPhoneA);
    expect(sms.sent).toHaveLength(2);
    if (first !== sms.lastCode()) await expect(reset.reset(studentPhoneA, first, 'brand-new')).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(reset.reset(studentPhoneA, sms.lastCode(), 'brand-new')).resolves.toBeUndefined();
  });
});

describe('login protection', () => {
  it('locks a phone for 15 minutes after 5 wrong passwords', async () => {
    const { auth, clock, studentPhoneA } = await setup();
    for (let i = 0; i < 4; i += 1) {
      await expect(auth.login({ phone: studentPhoneA, password: 'wrong-pass' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    }
    await expect(auth.login({ phone: studentPhoneA, password: 'wrong-pass' })).rejects.toMatchObject({ code: 'ACCOUNT_LOCKED', status: 429 });
    // even the right password is refused while locked
    await expect(auth.login({ phone: studentPhoneA, password: 'secret-1' })).rejects.toMatchObject({ code: 'ACCOUNT_LOCKED' });
    clock.advance(15 * 60_000 + 1);
    await expect(auth.login({ phone: studentPhoneA, password: 'secret-1' })).resolves.toHaveProperty('refreshToken');
  });

  it('a successful login resets the failure counter', async () => {
    const { auth, studentPhoneA } = await setup();
    for (let i = 0; i < 4; i += 1) await expect(auth.login({ phone: studentPhoneA, password: 'wrong-pass' })).rejects.toBeTruthy();
    await auth.login({ phone: studentPhoneA, password: 'secret-1' });
    await expect(auth.login({ phone: studentPhoneA, password: 'wrong-pass' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('a deactivated student cannot sign in to that tenant, and can after reactivation', async () => {
    const { auth, admin, t, studentPhoneA, db } = await setup();
    await auth.login({ phone: studentPhoneA, password: 'secret-1' });
    await admin.setActive(t.A.tenantId, t.A.teacherId, t.A.studentId, false);
    expect(await db.refreshToken.count({ where: { userId: t.A.studentId, revokedAt: null } })).toBe(0);
    await expect(auth.login({ phone: studentPhoneA, password: 'secret-1' })).rejects.toMatchObject({ code: 'ACCOUNT_DEACTIVATED', status: 403 });
    expect(await db.auditLog.count({ where: { action: 'student.deactivate' } })).toBe(1);
    await admin.setActive(t.A.tenantId, t.A.teacherId, t.A.studentId, true);
    await expect(auth.login({ phone: studentPhoneA, password: 'secret-1' })).resolves.toHaveProperty('refreshToken');
  });
});

describe('mustChangePassword on first login', () => {
  it('onboarded accounts get a random temporary password (not the phone), returned once and sent by SMS', async () => {
    const { onboarding, auth, sms, t } = await setup();
    const row = await onboarding.createStudent(t.A.tenantId, { name: 'طالب جديد', phone: '01111111111', grade: '3 ث', parentPhone: '01222222223' });
    expect(row.temporaryPassword).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(row.parentTemporaryPassword).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(row.temporaryPassword).not.toBe(row.parentTemporaryPassword);
    await expect(auth.login({ phone: '01111111111', password: '01111111111' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(auth.login({ phone: '01222222223', password: '01222222223' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(sms.sent.map((m) => m.phone)).toEqual(['01111111111', '01222222223']);
    expect(sms.sent[0].text).toContain(row.temporaryPassword!);
    // an existing account keeps its password and nothing is returned or sent
    const again = await onboarding.createStudent(t.B.tenantId, { name: 'طالب جديد', phone: '01111111111', grade: '3 ث' });
    expect(again.temporaryPassword).toBeNull();
    expect(sms.sent).toHaveLength(2);
  });

  it('is true for onboarded students and cleared by changing the temporary password', async () => {
    const { onboarding, auth, t } = await setup();
    const row = await onboarding.createStudent(t.A.tenantId, { name: 'طالب جديد', phone: '01111111111', grade: '3 ث' });
    const session = await auth.login({ phone: '01111111111', password: row.temporaryPassword! });
    expect(session.response.user.mustChangePassword).toBe(true);
    await auth.changePassword(row.id, session.refreshToken, row.temporaryPassword!, 'my-own-pass');
    const me = await auth.me({ userId: row.id, tenantId: t.A.tenantId, role: 'STUDENT' });
    expect(me.mustChangePassword).toBe(false);
  });

  it('the API only allows /auth/me and /auth/change-password (plus public auth routes) until the password is changed', async () => {
    const { onboarding, auth, db, t } = await setup();
    const row = await onboarding.createStudent(t.A.tenantId, { name: 'طالب جديد', phone: '01111111111', grade: '3 ث' });
    const guard = new PasswordChangeRequiredGuard(new Reflector(), db as unknown as PrismaService);
    const ctx = (handler: (...a: never[]) => unknown, cls: new (...a: never[]) => unknown, userId = row.id) => ({
      getHandler: () => handler, getClass: () => cls,
      switchToHttp: () => ({ getRequest: () => ({ user: { userId, tenantId: t.A.tenantId, role: 'STUDENT' } }) }),
    }) as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx(BillingController.prototype.wallet, BillingController))).rejects.toMatchObject({ code: 'PASSWORD_CHANGE_REQUIRED', status: 403 });
    await expect(guard.canActivate(ctx(AuthController.prototype.me, AuthController))).resolves.toBe(true);
    await expect(guard.canActivate(ctx(AuthController.prototype.changePassword, AuthController))).resolves.toBe(true);
    await expect(guard.canActivate(ctx(AuthController.prototype.logout, AuthController))).resolves.toBe(true);
    await expect(guard.canActivate(ctx(AuthController.prototype.refresh, AuthController))).resolves.toBe(true);
    // other users are unaffected
    await expect(guard.canActivate(ctx(BillingController.prototype.wallet, BillingController, t.A.studentId))).resolves.toBe(true);

    const session = await auth.login({ phone: '01111111111', password: row.temporaryPassword! });
    await auth.changePassword(row.id, session.refreshToken, row.temporaryPassword!, 'my-own-pass');
    await expect(guard.canActivate(ctx(BillingController.prototype.wallet, BillingController))).resolves.toBe(true);
  });

  it('is false for accounts that were not onboarded with the phone as password', async () => {
    const { auth, studentPhoneA } = await setup();
    const session = await auth.login({ phone: studentPhoneA, password: 'secret-1' });
    expect(session.response.user.mustChangePassword).toBe(false);
  });
});

describe('parent linking', () => {
  it('creates the parent if missing, links within the tenant only, and unlinks', async () => {
    const { admin, tenancy, t, db, users } = await setup();
    const linked = await admin.linkParent(t.A.tenantId, t.A.teacherId, t.A.studentId, { phone: '01222222222', name: 'ولي أمر أ' });
    const parent = await users.findById(linked.parentId);
    expect(parent?.mustChangePassword).toBe(true);
    expect(linked.temporaryPassword).toMatch(/^[A-Za-z0-9]{10}$/);
    await expect(users.checkPassword(parent!, '01222222222')).resolves.toBe(false);
    await expect(users.checkPassword(parent!, linked.temporaryPassword!)).resolves.toBe(true);
    expect(await tenancy.isParentOf(t.A.tenantId, linked.parentId, t.A.studentId)).toBe(true);
    expect((await tenancy.childrenOf(t.A.tenantId, linked.parentId)).map((c) => c.id)).toEqual([t.A.studentId]);
    // idempotent; an existing account gets no new password
    await expect(admin.linkParent(t.A.tenantId, t.A.teacherId, t.A.studentId, { phone: '01222222222' })).resolves.toMatchObject({ temporaryPassword: null });
    expect(await db.parentLink.count({ where: { tenantId: t.A.tenantId } })).toBe(1);
    // tenant B cannot link to tenant A's student
    await expect(admin.linkParent(t.B.tenantId, t.B.teacherId, t.A.studentId, { phone: '01222222222' })).rejects.toMatchObject({ status: 404 });
    // the student's own phone is refused
    await expect(admin.linkParent(t.A.tenantId, t.A.teacherId, t.A.studentId, { phone: '01000000201' })).rejects.toMatchObject({ code: 'PARENT_PHONE_SAME' });
    await admin.unlinkParent(t.A.tenantId, t.A.teacherId, t.A.studentId, linked.parentId);
    expect(await tenancy.isParentOf(t.A.tenantId, linked.parentId, t.A.studentId)).toBe(false);
    expect(await db.auditLog.count({ where: { action: 'parent.link' } })).toBe(2);
  });
});

describe('catalog CRUD', () => {
  it('blocks deleting a course with enrollments; archive hides it from students; empty courses delete', async () => {
    const { catalog, t, db } = await setup();
    await expect(catalog.deleteCourse(t.A.tenantId, t.A.courseId)).rejects.toMatchObject({ code: 'COURSE_HAS_ENROLLMENTS', status: 409 });
    await catalog.setArchived(t.A.tenantId, t.A.courseId, true);
    const student: AuthUser = { tenantId: t.A.tenantId, userId: t.A.studentId, role: 'STUDENT' };
    expect(await catalog.listCourses(student)).toEqual([]);
    const draft = await catalog.createCourse(t.A.tenantId, { title: 'Empty', grade: '3 ث', description: '', pricePiastres: 0, billing: 'MONTHLY', coverSymbol: 'E', coverColor: '#000' });
    const ch = await catalog.createChapter(t.A.tenantId, draft.id, { title: 'Ch' });
    await catalog.createLesson(t.A.tenantId, ch.id, { title: 'L1', type: 'VIDEO', durationSec: 60, maxViews: 3 });
    await catalog.deleteCourse(t.A.tenantId, draft.id);
    expect(await db.course.count({ where: { id: draft.id } })).toBe(0);
    expect(await db.chapter.count({ where: { courseId: draft.id } })).toBe(0);
    expect(await db.lesson.count({ where: { chapterId: ch.id } })).toBe(0);
  });

  it('edits, reorders and deletes chapters/lessons; other tenants get 404', async () => {
    const { catalog, t } = await setup();
    const c2 = await catalog.createChapter(t.A.tenantId, t.A.courseId, { title: 'Chapter 2' });
    const l1 = await catalog.createLesson(t.A.tenantId, c2.id, { title: 'L1', type: 'VIDEO', durationSec: 60, maxViews: 3 });
    const l2 = await catalog.createLesson(t.A.tenantId, c2.id, { title: 'L2', type: 'PDF', durationSec: null, maxViews: null });
    expect((await catalog.reorderChapters(t.A.tenantId, t.A.courseId, [c2.id, t.A.chapterId])).map((c) => c.id)).toEqual([c2.id, t.A.chapterId]);
    expect((await catalog.reorderLessons(t.A.tenantId, c2.id, [l2.id, l1.id])).map((l) => l.id)).toEqual([l2.id, l1.id]);
    await expect(catalog.reorderLessons(t.A.tenantId, c2.id, [l2.id])).rejects.toMatchObject({ code: 'REORDER_MISMATCH' });
    expect((await catalog.updateChapter(t.A.tenantId, c2.id, { title: 'Renamed' })).title).toBe('Renamed');
    expect((await catalog.updateLesson(t.A.tenantId, l1.id, { title: 'L1 edited', maxViews: 5 })).maxViews).toBe(5);
    await catalog.deleteLesson(t.A.tenantId, l2.id);
    expect((await catalog.reorderLessons(t.A.tenantId, c2.id, [l1.id]))[0].position).toBe(1);

    await expect(catalog.updateChapter(t.B.tenantId, c2.id, { title: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(catalog.updateLesson(t.B.tenantId, l1.id, { title: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(catalog.deleteLesson(t.B.tenantId, l1.id)).rejects.toMatchObject({ status: 404 });
    await expect(catalog.deleteChapter(t.B.tenantId, c2.id)).rejects.toMatchObject({ status: 404 });
    await expect(catalog.deleteCourse(t.B.tenantId, t.A.courseId)).rejects.toMatchObject({ status: 404 });
    await expect(catalog.setArchived(t.B.tenantId, t.A.courseId, true)).rejects.toMatchObject({ status: 404 });
    await catalog.deleteChapter(t.A.tenantId, c2.id);
    expect((await catalog.getCourse({ tenantId: t.A.tenantId, userId: t.A.teacherId, role: 'OWNER' }, t.A.courseId)).chapters.map((c) => c.position)).toEqual([1]);
  });
});

describe('assessment CRUD', () => {
  async function withExam() {
    const ctx = await setup();
    const q1 = await ctx.assessment.createQuestion(ctx.t.A.tenantId, { text: 'Q one?', choices: ['a', 'b'], correctIndex: 0, difficulty: 'EASY', chapterTitle: null });
    const q2 = await ctx.assessment.createQuestion(ctx.t.A.tenantId, { text: 'Q two?', choices: ['a', 'b', 'c'], correctIndex: 2, difficulty: 'HARD', chapterTitle: null });
    const exam = await ctx.assessment.createExam(ctx.t.A.tenantId, {
      title: 'Exam 1', courseId: ctx.t.A.courseId, opensAt: new Date(ctx.clock.now().getTime() - 60_000).toISOString(), durationMin: 30, questionIds: [q1.id], publish: false,
    });
    return { ...ctx, q1, q2, exam };
  }

  it('drafts can be edited and published; questions are frozen once an attempt exists', async () => {
    const { assessment, t, q1, q2, exam } = await withExam();
    expect(exam.status).toBe('DRAFT');
    const edited = await assessment.updateExam(t.A.tenantId, exam.id, { questionIds: [q1.id, q2.id], title: 'Exam 1b' });
    expect(edited.summary.questionsCount).toBe(2);
    expect((await assessment.publishExam(t.A.tenantId, exam.id)).status).toBe('OPEN');
    await assessment.startAttempt(t.A.tenantId, t.A.studentId, exam.id);
    await expect(assessment.updateExam(t.A.tenantId, exam.id, { questionIds: [q1.id] })).rejects.toMatchObject({ code: 'EXAM_HAS_ATTEMPTS', status: 409 });
    // non-question edits still work
    expect((await assessment.updateExam(t.A.tenantId, exam.id, { title: 'Exam 1c' })).summary.title).toBe('Exam 1c');
    expect((await assessment.examDetail(t.A.tenantId, exam.id)).attemptsCount).toBe(1);
  });

  it('question bank: in-use questions cannot be deleted; other tenants get 404', async () => {
    const { assessment, t, q1, q2, exam } = await withExam();
    await expect(assessment.deleteQuestion(t.A.tenantId, q1.id)).rejects.toMatchObject({ code: 'QUESTION_IN_USE' });
    await assessment.deleteQuestion(t.A.tenantId, q2.id);
    expect((await assessment.questionBank(t.A.tenantId)).map((q) => q.id)).toEqual([q1.id]);
    await expect(assessment.updateQuestion(t.B.tenantId, q1.id, { text: 'hack?', choices: ['x', 'y'], correctIndex: 1, difficulty: 'EASY', chapterTitle: null })).rejects.toMatchObject({ status: 404 });
    await expect(assessment.deleteQuestion(t.B.tenantId, q1.id)).rejects.toMatchObject({ status: 404 });
    await expect(assessment.updateExam(t.B.tenantId, exam.id, { title: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(assessment.publishExam(t.B.tenantId, exam.id)).rejects.toMatchObject({ status: 404 });
    expect(await assessment.questionBank(t.B.tenantId)).toEqual([]);
  });
});

describe('attendance, groups, live — tenant scoped', () => {
  it('creates centers/groups, sets and edits attendance manually, isolates tenants', async () => {
    const { attendance, t } = await setup();
    const center = await attendance.createCenter(t.A.tenantId, { name: 'سنتر المعادي', address: 'المعادي' });
    const group = await attendance.createGroup(t.A.tenantId, { name: 'مجموعة السبت', centerId: center.id, grade: '3 ث', days: [6, 2], startTime: '16:00' });
    expect(group.schedule).toContain('4:00م');
    await expect(attendance.createGroup(t.B.tenantId, { name: 'X', centerId: center.id, grade: '3 ث', days: [1], startTime: '10:00' })).rejects.toMatchObject({ status: 404 });
    await expect(attendance.updateCenter(t.B.tenantId, center.id, { name: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(attendance.updateGroup(t.B.tenantId, group.id, { name: 'hack' })).rejects.toMatchObject({ status: 404 });
    expect((await attendance.updateGroup(t.A.tenantId, group.id, { name: 'مجموعة الحد' })).name).toBe('مجموعة الحد');

    await attendance.addToGroup(t.A.tenantId, group.id, t.A.studentId);
    const first = await attendance.setAttendance(t.A.tenantId, { groupId: group.id, studentId: t.A.studentId, date: '2026-11-25', present: false });
    expect(first).toMatchObject({ previous: null, row: { present: false } });
    const second = await attendance.setAttendance(t.A.tenantId, { groupId: group.id, studentId: t.A.studentId, date: '2026-11-25', present: true });
    expect(second).toMatchObject({ previous: false, row: { present: true } });
    await expect(attendance.setAttendance(t.A.tenantId, { groupId: group.id, studentId: t.A.studentId, date: '2027-01-01', present: true })).rejects.toMatchObject({ code: 'FUTURE_DATE' });
    await expect(attendance.setAttendance(t.B.tenantId, { groupId: group.id, studentId: t.A.studentId, date: '2026-11-25', present: true })).rejects.toMatchObject({ status: 404 });
    await expect(attendance.roster(t.B.tenantId, group.id, '2026-11-25')).rejects.toMatchObject({ status: 404 });
  });

  it('cancel/reschedule notify invited students and are tenant scoped', async () => {
    const { live, t, db, clock } = await setup();
    const s = await live.schedule(t.A.tenantId, { title: 'مراجعة', courseId: t.A.courseId, startsAt: new Date(clock.now().getTime() + 3_600_000).toISOString(), durationMin: 60, audience: 'الكل', recordAutomatically: true });
    await expect(live.cancel(t.B.tenantId, s.id)).rejects.toMatchObject({ status: 404 });
    const moved = await live.reschedule(t.A.tenantId, s.id, { startsAt: new Date(clock.now().getTime() + 7_200_000).toISOString() });
    expect(new Date(moved.startsAt).getTime()).toBe(clock.now().getTime() + 7_200_000);
    expect((await live.cancel(t.A.tenantId, s.id)).status).toBe('CANCELLED');
    expect(await db.notification.count({ where: { tenantId: t.A.tenantId, userId: t.A.studentId } })).toBe(2);
    await expect(live.start(t.A.tenantId, s.id)).rejects.toMatchObject({ code: 'LIVE_CANCELLED' });
    expect(await live.list({ tenantId: t.A.tenantId, userId: t.A.studentId, role: 'STUDENT' })).toEqual([]);
  });

  it('student edit moves group and renames, scoped to tenant', async () => {
    const { admin, attendance, users, t } = await setup();
    const center = await attendance.createCenter(t.A.tenantId, { name: 'C', address: '' });
    const g1 = await attendance.createGroup(t.A.tenantId, { name: 'G1', centerId: center.id, grade: '3 ث', days: [1], startTime: '10:00' });
    const g2 = await attendance.createGroup(t.A.tenantId, { name: 'G2', centerId: null, grade: '3 ث', days: [2], startTime: '11:00' });
    await admin.update(t.A.tenantId, t.A.studentId, { groupId: g1.id, name: 'اسم جديد' });
    await admin.update(t.A.tenantId, t.A.studentId, { groupId: g2.id, grade: '2 ث' });
    expect((await attendance.placements(t.A.tenantId)).get(t.A.studentId)?.groupId).toBe(g2.id);
    expect((await users.findById(t.A.studentId))?.name).toBe('اسم جديد');
    await expect(admin.update(t.B.tenantId, t.A.studentId, { name: 'hack' })).rejects.toMatchObject({ status: 404 });
    await expect(admin.setActive(t.B.tenantId, t.B.teacherId, t.A.studentId, false)).rejects.toMatchObject({ status: 404 });
  });
});

describe('audit log', () => {
  it('lists the tenant’s entries newest first with actor names', async () => {
    const { audit, admin, t } = await setup();
    await admin.setActive(t.A.tenantId, t.A.teacherId, t.A.studentId, false);
    await admin.setActive(t.B.tenantId, t.B.teacherId, t.B.studentId, false);
    const page = await audit.list(t.A.tenantId, 1, 10);
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({ action: 'student.deactivate', actorName: 'Teacher A', targetId: t.A.studentId });
  });
});
