import type { AuthUser } from '../src/shared/auth/auth-user';
import { hashPassword, verifyPassword } from '../src/shared/security/password';
import { rankStudents } from '../src/domains/reporting/domain/leaderboard';
import { buildServices, seedTwoTenants } from './harness';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../src/domains/identity/auth.service';
import { PrismaService } from '../src/shared/prisma/prisma.service';

async function setup() {
  const s = buildServices();
  const t = await seedTwoTenants(s.db);
  const as = (tenantId: string, userId: string, role: AuthUser['role']): AuthUser => ({ tenantId, userId, role });
  return { ...s, t, as };
}

describe('Store: buying a course with the wallet', () => {
  async function withShopCourse() {
    const ctx = await setup();
    const course = await ctx.db.course.create({
      data: { tenantId: ctx.t.A.tenantId, title: 'Shop Course', grade: '3 ث', description: '', pricePiastres: 30_000, billing: 'ONE_TIME', state: 'PUBLISHED', coverSymbol: 'S', coverColor: '#000', rating: null },
    });
    return { ...ctx, shopId: course.id as string };
  }
  const credit = (db: Awaited<ReturnType<typeof setup>>['db'], tenantId: string, studentId: string, amountPiastres: number) =>
    db.walletTransaction.create({ data: { tenantId, studentId, label: 'شحن', amountPiastres, at: new Date('2026-11-01T00:00:00Z') } });

  it('lists only published, not-enrolled courses of the tenant', async () => {
    const { billing, t, shopId } = await withShopCourse();
    const store = await billing.store(t.A.tenantId, t.A.studentId);
    expect(store.courses.map((c) => c.id)).toEqual([shopId]);
    expect(store.courses[0].pricePiastres).toBe(30_000);
  });

  it('rejects an insufficient balance without enrolling or debiting', async () => {
    const { billing, t, db, shopId } = await withShopCourse();
    await credit(db, t.A.tenantId, t.A.studentId, 10_000);
    await expect(billing.buyCourse(t.A.tenantId, t.A.studentId, shopId)).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE', status: 409 });
    expect(await db.enrollment.count({ where: { courseId: shopId } })).toBe(0);
    expect(await billing.walletBalance(t.A.tenantId, t.A.studentId)).toBe(10_000);
  });

  it('debits once and enrolls; buying again is idempotent', async () => {
    const { billing, enrollment, t, db, shopId } = await withShopCourse();
    await credit(db, t.A.tenantId, t.A.studentId, 50_000);
    const first = await billing.buyCourse(t.A.tenantId, t.A.studentId, shopId);
    expect(first).toEqual({ courseId: shopId, alreadyOwned: false, chargedPiastres: 30_000, balancePiastres: 20_000 });
    expect(await enrollment.isEnrolled(t.A.tenantId, shopId, t.A.studentId)).toBe(true);
    expect(await db.payment.count({ where: { courseId: shopId, method: 'WALLET' } })).toBe(1);

    const again = await billing.buyCourse(t.A.tenantId, t.A.studentId, shopId);
    expect(again).toEqual({ courseId: shopId, alreadyOwned: true, chargedPiastres: 0, balancePiastres: 20_000 });
    expect(await db.walletTransaction.count({ where: { studentId: t.A.studentId, amountPiastres: { lt: 0 } } })).toBe(1);
    expect(await db.enrollment.count({ where: { courseId: shopId, studentId: t.A.studentId } })).toBe(1);
  });

  it('cannot buy another tenant’s course', async () => {
    const { billing, t, db, shopId } = await withShopCourse();
    await credit(db, t.B.tenantId, t.B.studentId, 100_000);
    await expect(billing.buyCourse(t.B.tenantId, t.B.studentId, shopId)).rejects.toMatchObject({ status: 404 });
  });
});

describe('Messages and notifications', () => {
  it('a teacher starts a thread, the student replies, unread counts follow', async () => {
    const { communication, t, as, clock } = await setup();
    const teacher = as(t.A.tenantId, t.A.teacherId, 'OWNER');
    const student = as(t.A.tenantId, t.A.studentId, 'STUDENT');
    const thread = await communication.startConversation(teacher, { participantId: t.A.studentId, subject: 'واجب', body: 'ذاكري الفصل التاني' });
    expect(thread.messages).toHaveLength(1);

    const [mine] = await communication.listConversations(student);
    expect(mine).toMatchObject({ id: thread.conversation.id, unread: 1, counterpart: { id: t.A.teacherId, role: 'TEACHER' } });
    clock.advance(60_000);
    await communication.send(student, thread.conversation.id, 'حاضر');
    expect((await communication.listConversations(student))[0].unread).toBe(0);
    expect((await communication.listConversations(teacher))[0]).toMatchObject({ unread: 1, counterpart: { role: 'STUDENT' } });

    const notes = await communication.listNotifications(t.A.tenantId, t.A.studentId);
    expect(notes.unread).toBe(1);
  });

  it('conversations are isolated by tenant and by participant', async () => {
    const { communication, t, as, db } = await setup();
    const teacherA = as(t.A.tenantId, t.A.teacherId, 'OWNER');
    const thread = await communication.startConversation(teacherA, { participantId: t.A.studentId, subject: '', body: 'سر' });
    const id = thread.conversation.id;

    const teacherB = as(t.B.tenantId, t.B.teacherId, 'OWNER');
    await expect(communication.thread(teacherB, id)).rejects.toMatchObject({ status: 404 });
    await expect(communication.send(teacherB, id, 'x')).rejects.toMatchObject({ status: 404 });
    expect(await communication.listConversations(teacherB)).toEqual([]);
    // a teacher cannot open a thread with a user of another tenant
    await expect(communication.startConversation(teacherA, { participantId: t.B.studentId, subject: '', body: 'x' })).rejects.toMatchObject({ status: 404 });

    const other = await db.user.create({ data: { name: 'Other', phone: '01000000777', passwordHash: 'x' } });
    await db.membership.create({ data: { tenantId: t.A.tenantId, userId: other.id, role: 'STUDENT', studentCode: 'H-1002' } });
    const otherStudent = as(t.A.tenantId, other.id as string, 'STUDENT');
    await expect(communication.thread(otherStudent, id)).rejects.toMatchObject({ status: 404 });
    expect(await communication.listConversations(otherStudent)).toEqual([]);
    expect(await db.message.count({ where: { conversationId: id } })).toBe(1);
  });

  it('only the owner can mark a notification read', async () => {
    const { communication, t } = await setup();
    await communication.notify(t.A.tenantId, t.A.studentId, 'a', 'b');
    const { items } = await communication.listNotifications(t.A.tenantId, t.A.studentId);
    await expect(communication.markRead(t.A.tenantId, t.A.teacherId, items[0].id)).rejects.toMatchObject({ status: 404 });
    await expect(communication.markRead(t.B.tenantId, t.A.studentId, items[0].id)).rejects.toMatchObject({ status: 404 });
    await communication.markRead(t.A.tenantId, t.A.studentId, items[0].id);
    expect((await communication.listNotifications(t.A.tenantId, t.A.studentId)).unread).toBe(0);
    await communication.notify(t.A.tenantId, t.A.studentId, 'c', 'd');
    await communication.markAllRead(t.A.tenantId, t.A.studentId);
    expect((await communication.listNotifications(t.A.tenantId, t.A.studentId)).unread).toBe(0);
  });
});

describe('Homework', () => {
  it('teacher creates, enrolled student submits once, counts update', async () => {
    const { homework, t, clock } = await setup();
    const hw = await homework.create(t.A.tenantId, { courseId: t.A.courseId, title: 'واجب 1', description: '', dueAt: new Date(clock.now().getTime() + 86_400_000).toISOString() });
    expect(hw).toMatchObject({ submissions: 0, assigned: 1, late: false });

    const mine = await homework.listForStudent(t.A.tenantId, t.A.studentId);
    expect(mine).toHaveLength(1);
    const done = await homework.submit(t.A.tenantId, t.A.studentId, hw.id, 'الحل');
    expect(done.done).toBe(true);
    await expect(homework.submit(t.A.tenantId, t.A.studentId, hw.id, 'تاني')).rejects.toMatchObject({ code: 'HOMEWORK_ALREADY_SUBMITTED' });
    expect((await homework.listForTeacher(t.A.tenantId))[0].submissions).toBe(1);

    await expect(homework.submit(t.B.tenantId, t.B.studentId, hw.id, 'x')).rejects.toMatchObject({ status: 404 });
    expect(await homework.listForTeacher(t.B.tenantId)).toEqual([]);
    await expect(homework.create(t.B.tenantId, { courseId: t.A.courseId, title: 'xxx', description: '', dueAt: clock.now().toISOString() })).rejects.toMatchObject({ status: 404 });
  });
});

describe('Lesson progress', () => {
  it('counts views against maxViews and only moves forward', async () => {
    const { catalog, t, db } = await setup();
    const lesson = await catalog.createLesson(t.A.tenantId, t.A.chapterId, { title: 'درس', type: 'VIDEO', durationSec: 100, maxViews: 1 });
    const p1 = await catalog.reportProgress(t.A.tenantId, t.A.studentId, lesson.id, { positionSec: 40, completed: false, newView: true });
    expect(p1).toMatchObject({ views: 1, viewsLeft: 0, positionSec: 40, progressPct: 40, completed: false });
    const p2 = await catalog.reportProgress(t.A.tenantId, t.A.studentId, lesson.id, { positionSec: 95, completed: false, newView: false });
    expect(p2).toMatchObject({ positionSec: 95, progressPct: 100, completed: true });
    await expect(catalog.reportProgress(t.A.tenantId, t.A.studentId, lesson.id, { positionSec: 0, completed: false, newView: true }))
      .rejects.toMatchObject({ code: 'VIEW_LIMIT_REACHED' });
    const player = await catalog.lessonPlayer(t.A.tenantId, t.A.studentId, lesson.id);
    expect(player.siblings[0].completed).toBe(true);
    await expect(catalog.lessonPlayer(t.B.tenantId, t.B.studentId, lesson.id)).rejects.toMatchObject({ status: 404 });
    expect(await db.lessonProgress.count()).toBe(1);
  });
});

describe('Change password', () => {
  it('rejects a wrong old password and accepts the right one', async () => {
    const { users, db } = await setup();
    const u = await db.user.create({ data: { name: 'P', phone: '01000000888', passwordHash: await hashPassword('old-pass') } });
    await expect(users.changePassword(u.id as string, 'nope', 'new-pass')).rejects.toMatchObject({ code: 'WRONG_PASSWORD', status: 400 });
    expect(await verifyPassword('old-pass', (await db.user.findUnique({ where: { id: u.id } }))!.passwordHash as string)).toBe(true);
    await users.changePassword(u.id as string, 'old-pass', 'new-pass');
    expect(await verifyPassword('new-pass', (await db.user.findUnique({ where: { id: u.id } }))!.passwordHash as string)).toBe(true);
  });
});

describe('Change password sessions', () => {
  it('revokes other refresh tokens but keeps the current one', async () => {
    const { users, tenancy, clock, db, t } = await setup();
    const auth = new AuthService(db as unknown as PrismaService, new JwtService(), users, tenancy, clock);
    await db.user.update({ where: { id: t.A.studentId }, data: { passwordHash: await hashPassword('old-pass') } });
    const current = await auth.login({ phone: '01000000201', password: 'old-pass' });
    const other = await auth.login({ phone: '01000000201', password: 'old-pass' });
    const teacherToken = await db.refreshToken.create({ data: { tenantId: t.A.tenantId, userId: t.A.teacherId, tokenHash: 'teacher', expiresAt: new Date(clock.now().getTime() + 86_400_000) } });
    await auth.changePassword(t.A.studentId, current.refreshToken, 'old-pass', 'new-pass');
    await expect(auth.refresh(other.refreshToken)).rejects.toMatchObject({ status: 401 });
    const rotated = await auth.refresh(current.refreshToken);
    expect(rotated.response.user).toBeTruthy();
    expect((await db.refreshToken.findUnique({ where: { id: teacherToken.id } }))!.revokedAt).toBeFalsy();
  });
});

describe('Leaderboard points', () => {
  it('ranks by answers, lessons and homework', () => {
    const r = rankStudents({
      studentIds: ['a', 'b', 'c'],
      attempts: [{ studentId: 'a', score: 3 }, { studentId: 'x', score: 99 }],
      completedLessons: new Map([['b', 10]]),
      homework: [{ studentId: 'c', onTime: true }, { studentId: 'c', onTime: false }],
    });
    expect(r).toEqual([
      { studentId: 'b', points: 50, position: 1 },
      { studentId: 'a', points: 30, position: 2 },
      { studentId: 'c', points: 25, position: 3 },
    ]);
  });
});
