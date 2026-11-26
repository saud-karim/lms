import { HttpResponse } from 'msw';
import {
  CenterRequest, ForgotPasswordRequest, GroupRequest, LinkParentRequest, QuestionRequest, ReorderRequest, RescheduleLiveRequest, ResetPasswordRequest,
  SetAttendanceRequest, UpdateCenterRequest, UpdateChapterRequest, UpdateExamRequest, UpdateGroupRequest, UpdateLessonRequest, UpdateStudentRequest,
  TOTAL_COUNT_HEADER, type AuditEntry, type StudentProfile,
} from '@hessa/contracts';
import { db, USERS, type Db } from './db';
import { err, on, raw } from './handler-kit';

/* Mirrors the "launch gaps" API: password reset, CRUD, parent links, manual attendance, audit, pagination. */

/** Mock-only state that resets with the db (keyed by the current db object). */
type Extra = {
  archived: Set<string>;
  inactive: Set<string>;
  unlinked: Set<string>;
  parents: Map<string, { parentId: string; name: string; phone: string }>;
  marks: Map<string, boolean>;
  audit: AuditEntry[];
  otp: Map<string, { code: string; expiresAt: number; attempts: number; sentAt: number }>;
};
const extras = new WeakMap<Db, Extra>();
export function extra(): Extra {
  let x = extras.get(db.current);
  if (!x) {
    x = { archived: new Set(), inactive: new Set(), unlinked: new Set(), parents: new Map(), marks: new Map(), audit: [], otp: new Map() };
    extras.set(db.current, x);
  }
  return x;
}
/** The demo OTP is fixed so the flow can be tried without SMS. */
export const MOCK_OTP = '123456';

const ok204 = () => new HttpResponse(null, { status: 204 });
const audit = (actorId: string, action: string, targetType: string, targetId: string, meta: Record<string, unknown> | null = null) => {
  extra().audit.unshift({ id: 'au' + Date.now().toString(36) + extra().audit.length, action, targetType, targetId, actorId, actorName: USERS.teacher.name, meta, createdAt: new Date().toISOString() });
};

/** Applies ?page&pageSize like the API (shared/list.ts) and sets X-Total-Count. */
export function listJson<T>(url: URL, rows: T[]): Response {
  const page = Number(url.searchParams.get('page') ?? 0), size = Number(url.searchParams.get('pageSize') ?? 0);
  const items = page || size ? rows.slice(((page || 1) - 1) * (size || 25), (page || 1) * (size || 25)) : rows;
  return HttpResponse.json(items, { headers: { [TOTAL_COUNT_HEADER]: String(rows.length) } });
}

/** Parent fields of a mock student profile (default parent from profileOf unless unlinked / re-linked). */
export function parentFields(p: StudentProfile): Partial<StudentProfile> {
  const x = extra();
  const linked = x.parents.get(p.id);
  if (linked) return { parentId: linked.parentId, parentName: linked.name, parentPhone: linked.phone, active: !x.inactive.has(p.id) };
  if (x.unlinked.has(p.id)) return { parentId: null, parentName: null, parentPhone: null, active: !x.inactive.has(p.id) };
  return { parentId: p.id === 'st-2' ? USERS.parent.id : 'par-' + p.id, active: !x.inactive.has(p.id) };
}

const findLesson = (id: string) => {
  for (const c of db.current.courses) for (const ch of c.chapters) { const l = ch.lessons.find((x) => x.id === id); if (l) return { c, ch, l }; }
  return null;
};
const findChapter = (id: string) => {
  for (const c of db.current.courses) { const ch = c.chapters.find((x) => x.id === id); if (ch) return { c, ch }; }
  return null;
};
const reorder = <T extends { id: string; position: number }>(items: T[], ids: string[]): T[] | null => {
  if (ids.length !== items.length || !items.every((i) => ids.includes(i.id))) return null;
  const out = ids.map((id) => items.find((i) => i.id === id)!);
  out.forEach((x, i) => { x.position = i + 1; });
  return out;
};
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const schedule = (days: number[], t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${days.map((d) => DAY_NAMES[d]).join(' و')} ${h % 12 || 12}:${String(m).padStart(2, '0')}${h >= 12 ? 'م' : 'ص'}`;
};

export const launchHandlers = [
  /* ---------- identity ---------- */
  raw('forgotPassword', async ({ request }) => {
    const r = ForgotPasswordRequest.safeParse(await request.json().catch(() => ({})));
    if (!r.success) return err(400, 'VALIDATION_ERROR', r.error.issues[0]?.message ?? 'رقم غير صالح');
    const u = Object.values(USERS).find((x) => x.phone === r.data.phone);
    const prev = extra().otp.get(r.data.phone);
    if (u && (!prev || Date.now() - prev.sentAt > 60_000)) extra().otp.set(r.data.phone, { code: MOCK_OTP, expiresAt: Date.now() + 600_000, attempts: 0, sentAt: Date.now() });
    return ok204();
  }),
  raw('resetPassword', async ({ request }) => {
    const r = ResetPasswordRequest.safeParse(await request.json().catch(() => ({})));
    if (!r.success) return err(400, 'VALIDATION_ERROR', r.error.issues[0]?.message ?? 'البيانات غير صالحة');
    const otp = extra().otp.get(r.data.phone);
    if (!otp || otp.expiresAt < Date.now()) return err(400, 'OTP_INVALID', 'الكود غير صحيح أو انتهت صلاحيته');
    if (otp.attempts >= 5) return err(429, 'OTP_TOO_MANY_ATTEMPTS', 'محاولات كتير غلط — اطلب كود جديد');
    if (otp.code !== r.data.code) { otp.attempts += 1; return err(400, 'OTP_INVALID', 'الكود غير صحيح أو انتهت صلاحيته'); }
    extra().otp.delete(r.data.phone);
    const u = Object.values(USERS).find((x) => x.phone === r.data.phone)!;
    db.current.passwords.set(u.id, r.data.newPassword);
    return ok204();
  }),

  /* ---------- catalog ---------- */
  on('archiveCourse', 'T', ({ params }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    extra().archived.add(c.id);
    return HttpResponse.json({ ...c, archived: true });
  }),
  on('unarchiveCourse', 'T', ({ params }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    extra().archived.delete(c.id);
    return HttpResponse.json({ ...c, archived: false });
  }),
  on('deleteCourse', 'T', ({ params, user }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    if (c.studentsCount > 0) return err(409, 'COURSE_HAS_ENROLLMENTS', `الكورس فيه ${c.studentsCount} طالب مشترك — مينفعش يتمسح، أرشفه بدل كده`);
    db.current.courses = db.current.courses.filter((x) => x !== c);
    audit(user.id, 'course.delete', 'course', c.id, { title: c.title });
    return ok204();
  }),
  on('reorderChapters', 'T', async ({ params, body }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    const out = reorder(c.chapters, (await body(ReorderRequest)).ids);
    if (!out) return err(400, 'REORDER_MISMATCH', 'الترتيب لازم يشمل كل العناصر مرة واحدة');
    c.chapters = out;
    return HttpResponse.json(out);
  }),
  on('updateChapter', 'T', async ({ params, body }) => {
    const f = findChapter(params.id!);
    if (!f) return err(404, 'NOT_FOUND', 'الفصل غير موجود');
    f.ch.title = (await body(UpdateChapterRequest)).title;
    return HttpResponse.json(f.ch);
  }),
  on('deleteChapter', 'T', ({ params }) => {
    const f = findChapter(params.id!);
    if (!f) return err(404, 'NOT_FOUND', 'الفصل غير موجود');
    f.c.chapters = f.c.chapters.filter((x) => x !== f.ch);
    f.c.chapters.forEach((x, i) => { x.position = i + 1; });
    return ok204();
  }),
  on('reorderLessons', 'T', async ({ params, body }) => {
    const f = findChapter(params.id!);
    if (!f) return err(404, 'NOT_FOUND', 'الفصل غير موجود');
    const out = reorder(f.ch.lessons, (await body(ReorderRequest)).ids);
    if (!out) return err(400, 'REORDER_MISMATCH', 'الترتيب لازم يشمل كل العناصر مرة واحدة');
    f.ch.lessons = out;
    return HttpResponse.json(out);
  }),
  on('updateLesson', 'T', async ({ params, body }) => {
    const f = findLesson(params.id!);
    if (!f) return err(404, 'NOT_FOUND', 'الدرس غير موجود');
    const b = await body(UpdateLessonRequest);
    Object.assign(f.l, Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)));
    return HttpResponse.json(f.l);
  }),
  on('deleteLesson', 'T', ({ params }) => {
    const f = findLesson(params.id!);
    if (!f) return err(404, 'NOT_FOUND', 'الدرس غير موجود');
    f.ch.lessons = f.ch.lessons.filter((x) => x !== f.l);
    f.ch.lessons.forEach((x, i) => { x.position = i + 1; });
    return ok204();
  }),

  /* ---------- people ---------- */
  on('updateStudent', 'T', async ({ params, body }) => {
    const s = db.current.students.find((x) => x.id === params.id);
    if (!s) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    const b = await body(UpdateStudentRequest);
    if (b.name) s.name = b.name;
    if (b.grade) s.grade = b.grade;
    if (b.groupId !== undefined) {
      const g = db.current.groups.find((x) => x.id === b.groupId);
      s.groupName = g?.name ?? null;
      s.centerName = g ? db.current.centers.find((c) => c.id === g.centerId)?.name ?? null : null;
    }
    return ok204();
  }),
  on('deactivateStudent', 'T', ({ params, user }) => {
    if (!db.current.students.some((x) => x.id === params.id)) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    extra().inactive.add(params.id!); audit(user.id, 'student.deactivate', 'student', params.id!);
    return ok204();
  }),
  on('reactivateStudent', 'T', ({ params, user }) => {
    if (!db.current.students.some((x) => x.id === params.id)) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    extra().inactive.delete(params.id!); audit(user.id, 'student.reactivate', 'student', params.id!);
    return ok204();
  }),
  on('linkParent', 'T', async ({ params, body, user }) => {
    const s = db.current.students.find((x) => x.id === params.id);
    if (!s) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    const b = await body(LinkParentRequest);
    if (b.phone === s.phone) return err(400, 'PARENT_PHONE_SAME', 'رقم ولي الأمر لازم يختلف عن رقم الطالب');
    const p = { parentId: 'par-' + b.phone, name: b.name ?? 'ولي أمر ' + s.name.split(' ')[0], phone: b.phone };
    extra().parents.set(s.id, p); extra().unlinked.delete(s.id);
    audit(user.id, 'parent.link', 'student', s.id, { parentId: p.parentId });
    return HttpResponse.json({ ...p, temporaryPassword: null }, { status: 201 });
  }),
  on('unlinkParent', 'T', ({ params, user }) => {
    if (!db.current.students.some((x) => x.id === params.id)) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    extra().parents.delete(params.id!); extra().unlinked.add(params.id!);
    audit(user.id, 'parent.unlink', 'student', params.id!, { parentId: params.parentId });
    return ok204();
  }),

  /* ---------- attendance ---------- */
  on('createCenter', 'T', async ({ body }) => {
    const b = await body(CenterRequest);
    const c = { id: 'c-' + Date.now().toString(36), name: b.name, address: b.address, studentsCount: 0 };
    db.current.centers.push(c);
    return HttpResponse.json(c, { status: 201 });
  }),
  on('updateCenter', 'T', async ({ params, body }) => {
    const c = db.current.centers.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'السنتر غير موجود');
    const b = await body(UpdateCenterRequest);
    if (b.name) c.name = b.name;
    if (b.address !== undefined) c.address = b.address;
    return HttpResponse.json(c);
  }),
  on('createGroup', 'T', async ({ body }) => {
    const b = await body(GroupRequest);
    const g = { id: 'g-' + Date.now().toString(36), centerId: b.centerId, name: b.name, schedule: schedule(b.days, b.startTime), studentsCount: 0 };
    db.current.groups.push(g);
    return HttpResponse.json(g, { status: 201 });
  }),
  on('updateGroup', 'T', async ({ params, body }) => {
    const g = db.current.groups.find((x) => x.id === params.id);
    if (!g) return err(404, 'NOT_FOUND', 'المجموعة غير موجودة');
    const b = await body(UpdateGroupRequest);
    if (b.name) g.name = b.name;
    if (b.centerId !== undefined) g.centerId = b.centerId;
    if (b.days && b.startTime) g.schedule = schedule(b.days, b.startTime);
    return HttpResponse.json(g);
  }),
  on('attendanceRoster', 'T', ({ url }) => {
    const groupId = url.searchParams.get('groupId') ?? '', date = url.searchParams.get('date') ?? '';
    const g = db.current.groups.find((x) => x.id === groupId);
    if (!g) return err(404, 'NOT_FOUND', 'المجموعة غير موجودة');
    const rows = db.current.students.filter((s) => s.groupName === g.name).slice(0, 12)
      .map((s) => ({ studentId: s.id, name: s.name, code: s.code, present: extra().marks.get(`${groupId}|${date}|${s.id}`) ?? null }));
    return HttpResponse.json(rows);
  }),
  on('setAttendance', 'T', async ({ body, user }) => {
    const b = await body(SetAttendanceRequest);
    const s = db.current.students.find((x) => x.id === b.studentId);
    if (!s) return err(404, 'NOT_FOUND', 'الطالب غير موجود');
    if (b.date > new Date().toISOString().slice(0, 10)) return err(400, 'FUTURE_DATE', 'مينفعش تسجل حضور ليوم لسه مجاش');
    const key = `${b.groupId}|${b.date}|${b.studentId}`;
    const previous = extra().marks.get(key) ?? null;
    extra().marks.set(key, b.present);
    audit(user.id, previous === null ? 'attendance.set' : 'attendance.edit', 'student', s.id, { groupId: b.groupId, date: b.date, previous, present: b.present });
    return HttpResponse.json({ studentId: s.id, name: s.name, code: s.code, present: b.present });
  }),

  /* ---------- assessment ---------- */
  on('getExam', 'T', ({ params }) => {
    const e = db.current.exams.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'الامتحان غير موجود');
    return HttpResponse.json({ id: e.id, title: e.title, courseId: e.courseId, opensAt: e.opensAt, durationMin: e.durationMin, state: e.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED', questionIds: e.questionIds, attemptsCount: e.submissions });
  }),
  on('updateExam', 'T', async ({ params, body, user }) => {
    const e = db.current.exams.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'الامتحان غير موجود');
    const b = await body(UpdateExamRequest);
    if (b.questionIds && e.submissions > 0) return err(409, 'EXAM_HAS_ATTEMPTS', 'في طلاب بدأوا الامتحان — مينفعش تغيّر الأسئلة دلوقتي');
    if (b.title) e.title = b.title;
    if (b.durationMin) e.durationMin = b.durationMin;
    if (b.opensAt) e.opensAt = b.opensAt;
    if (b.questionIds) e.questionIds = b.questionIds;
    audit(user.id, 'exam.edit', 'exam', e.id, { changed: Object.keys(b) });
    return HttpResponse.json({ id: e.id, title: e.title, courseTitle: db.current.courses.find((c) => c.id === e.courseId)?.title ?? '', opensAt: e.opensAt, durationMin: e.durationMin, questionsCount: e.questionIds.length, status: e.status, submissions: e.submissions, avgScore: e.avgScore });
  }),
  on('publishExam', 'T', ({ params, user }) => {
    const e = db.current.exams.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'الامتحان غير موجود');
    if (e.status === 'DRAFT') e.status = Date.parse(e.opensAt) <= Date.now() ? 'OPEN' : 'SCHEDULED';
    audit(user.id, 'exam.publish', 'exam', e.id, { title: e.title });
    return HttpResponse.json({ id: e.id, title: e.title, courseTitle: db.current.courses.find((c) => c.id === e.courseId)?.title ?? '', opensAt: e.opensAt, durationMin: e.durationMin, questionsCount: e.questionIds.length, status: e.status, submissions: e.submissions, avgScore: e.avgScore });
  }),
  on('createQuestion', 'T', async ({ body }) => {
    const b = await body(QuestionRequest);
    const q = { id: 'q' + Date.now().toString(36), text: b.text, choices: b.choices, correctIndex: b.correctIndex, difficulty: b.difficulty, chapterTitle: b.chapterTitle ?? '' };
    db.current.questions.push(q);
    return HttpResponse.json(q, { status: 201 });
  }),
  on('updateQuestion', 'T', async ({ params, body }) => {
    const q = db.current.questions.find((x) => x.id === params.id);
    if (!q) return err(404, 'NOT_FOUND', 'السؤال غير موجود');
    const b = await body(QuestionRequest);
    Object.assign(q, { ...b, chapterTitle: b.chapterTitle ?? '' });
    return HttpResponse.json(q);
  }),
  on('deleteQuestion', 'T', ({ params }) => {
    const q = db.current.questions.find((x) => x.id === params.id);
    if (!q) return err(404, 'NOT_FOUND', 'السؤال غير موجود');
    if (db.current.exams.some((e) => e.questionIds.includes(q.id))) return err(409, 'QUESTION_IN_USE', 'السؤال مستخدم في امتحان — شيله من الامتحان الأول');
    db.current.questions = db.current.questions.filter((x) => x !== q);
    return ok204();
  }),

  /* ---------- live ---------- */
  on('cancelLive', 'T', ({ params }) => {
    const l = db.current.live.find((x) => x.id === params.id);
    if (!l) return err(404, 'NOT_FOUND', 'اللايف غير موجود');
    if (l.status !== 'SCHEDULED') return err(409, 'LIVE_NOT_SCHEDULED', 'مينفعش تلغي بث بدأ أو خلص');
    l.status = 'CANCELLED';
    return HttpResponse.json(l);
  }),
  on('rescheduleLive', 'T', async ({ params, body }) => {
    const l = db.current.live.find((x) => x.id === params.id);
    if (!l) return err(404, 'NOT_FOUND', 'اللايف غير موجود');
    if (l.status !== 'SCHEDULED') return err(409, 'LIVE_NOT_SCHEDULED', 'مينفعش تغيّر معاد بث بدأ أو خلص أو اتلغى');
    const b = await body(RescheduleLiveRequest);
    l.startsAt = b.startsAt; if (b.durationMin) l.durationMin = b.durationMin;
    db.current.live.sort((a, z) => a.startsAt.localeCompare(z.startsAt));
    return HttpResponse.json(l);
  }),

  /* ---------- audit ---------- */
  on('auditLog', 'T', ({ url, user }) => {
    if (user.role !== 'OWNER') return err(403, 'FORBIDDEN', 'سجل العمليات متاح لصاحب الأكاديمية فقط');
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1)), pageSize = Math.min(100, Number(url.searchParams.get('pageSize') ?? 25));
    const all = extra().audit;
    return HttpResponse.json({ items: all.slice((page - 1) * pageSize, page * pageSize), total: all.length, page, pageSize });
  }),
];
