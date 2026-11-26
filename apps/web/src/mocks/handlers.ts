import { HttpResponse } from 'msw';
import {
  AttachRecordingRequest, CreateChapterRequest, CreateCodeBatchRequest, CreateCourseRequest, CreateExamRequest,
  CreateLessonRequest, CreateStudentRequest, DemoLoginRequest, LoginRequest, RecordPaymentRequest, RedeemCodeRequest,
  PayDueRequest, ScanAttendanceRequest, ScheduleLiveRequest, SubmitAttemptRequest, UpdateCourseRequest,
  type CourseSummary, type ParentWeekly, type StudentHome, type TeacherDashboard,
} from '@hessa/contracts';
import { db, DEMO_PASSWORD, profileOf, USERS } from './db';
import { featureHandlers, myHomework, ranking } from './features-handlers';
import { auth, err, on, raw, setSession, getSession, type DemoRole } from './handler-kit';
import { paymentHandlers } from './payments-handlers';
import { extra, launchHandlers, listJson, parentFields } from './launch-handlers';

const summaryOf = (c: (typeof db.current.courses)[number]): CourseSummary => {
  const { description: _d, chapters: _c, ...rest } = c;
  return { ...rest, lessonsCount: c.chapters.reduce((a, ch) => a + ch.lessons.length, 0) };
};
const examSummary = (e: (typeof db.current.exams)[number]) => ({
  id: e.id, title: e.title, courseTitle: db.current.courses.find((c) => c.id === e.courseId)?.title ?? '', opensAt: e.opensAt,
  durationMin: e.durationMin, questionsCount: e.questionIds.length, status: e.status, submissions: e.submissions, avgScore: e.avgScore,
});

export const handlers = [
  /* ---------------- identity ---------------- */
  raw('login', async ({ request }) => {
    const r = LoginRequest.safeParse(await request.json().catch(() => ({})));
    if (!r.success) return err(400, 'VALIDATION', r.error.issues[0]?.message ?? 'البيانات مش مظبوطة');
    const u = Object.entries(USERS).find(([, x]) => x.phone === r.data.phone);
    if (!u || r.data.password !== (db.current.passwords.get(u[1].id) ?? DEMO_PASSWORD)) return err(401, 'BAD_CREDENTIALS', 'رقم الموبايل أو كلمة السر مش مظبوطين');
    setSession(u[0] as DemoRole);
    return auth(u[1]);
  }),
  raw('demoLogin', async ({ request }) => {
    const r = DemoLoginRequest.safeParse(await request.json().catch(() => ({})));
    if (!r.success) return err(400, 'VALIDATION', 'اختار دور');
    setSession(r.data.role);
    return auth(USERS[r.data.role]);
  }),
  raw('refresh', () => { const r = getSession(); return r ? auth(USERS[r]) : err(401, 'NO_SESSION', 'الجلسة خلصت'); }),
  raw('logout', () => { setSession(null); return new HttpResponse(null, { status: 204 }); }),
  on('me', 'any', ({ user }) => HttpResponse.json(user)),

  /* ---------------- catalog ---------------- */
  on('listCourses', 'any', ({ user, url }) => {
    const all = db.current.courses;
    const list = user.role === 'STUDENT' ? all.filter((c) => db.current.enrolled.includes(c.id) && !extra().archived.has(c.id)) : all;
    return listJson(url, list.map((c) => ({ ...summaryOf(c), archived: extra().archived.has(c.id) })));
  }),
  on('createCourse', 'T', async ({ body }) => {
    const b = await body(CreateCourseRequest);
    const c = { ...b, id: 'c' + Date.now().toString(36), state: 'DRAFT' as const, studentsCount: 0, lessonsCount: 0, rating: null, monthRevenuePiastres: 0, updatedAt: new Date().toISOString(), chapters: [] };
    db.current.courses.unshift(c);
    return HttpResponse.json(c, { status: 201 });
  }),
  on('getCourse', 'any', ({ params, user }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c || (user.role === 'STUDENT' && !db.current.enrolled.includes(c.id))) return err(404, 'NOT_FOUND', 'الكورس مش موجود');
    return HttpResponse.json({ ...c, lessonsCount: summaryOf(c).lessonsCount, archived: extra().archived.has(c.id) });
  }),
  on('updateCourse', 'T', async ({ params, body }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس مش موجود');
    Object.assign(c, await body(UpdateCourseRequest), { updatedAt: new Date().toISOString() });
    return HttpResponse.json(c);
  }),
  on('publishCourse', 'T', ({ params }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس مش موجود');
    if (!c.chapters.some((ch) => ch.lessons.length)) return err(409, 'EMPTY_COURSE', 'ضيف درس واحد على الأقل قبل النشر');
    c.state = 'PUBLISHED';
    return HttpResponse.json(c);
  }),
  on('createChapter', 'T', async ({ params, body }) => {
    const c = db.current.courses.find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس مش موجود');
    const b = await body(CreateChapterRequest);
    const ch = { id: `${c.id}-ch${Date.now().toString(36)}`, courseId: c.id, title: b.title, position: c.chapters.length + 1, lessons: [] };
    c.chapters.push(ch);
    return HttpResponse.json(ch, { status: 201 });
  }),
  on('createLesson', 'T', async ({ params, body }) => {
    const ch = db.current.courses.flatMap((c) => c.chapters).find((x) => x.id === params.id);
    if (!ch) return err(404, 'NOT_FOUND', 'الفصل مش موجود');
    const b = await body(CreateLessonRequest);
    const l = { id: `${ch.id}-l${Date.now().toString(36)}`, chapterId: ch.id, position: ch.lessons.length + 1, state: 'PUBLISHED' as const, views: 0, ...b };
    ch.lessons.push(l);
    return HttpResponse.json(l, { status: 201 });
  }),

  /* ---------------- people & attendance ---------------- */
  on('listStudents', 'T', ({ url }) => {
    const q = url.searchParams;
    const search = (q.get('search') ?? '').trim().replace(/\s/g, '');
    const center = q.get('centerId');
    const centerName = center ? CENTER_NAME(center) : null;
    const status = q.get('status');
    const page = Math.max(1, Number(q.get('page') ?? 1)), pageSize = Math.min(100, Math.max(1, Number(q.get('pageSize') ?? 25)));
    const list = db.current.students.filter((s) =>
      (!search || s.name.replace(/\s/g, '').includes(search) || s.phone.includes(search)) &&
      (!centerName || s.centerName === centerName) &&
      (!status || (status === 'LATE_PAYMENT' ? s.paymentStatus === 'LATE' : status === 'REGULAR' ? s.status === 'REGULAR' && s.paymentStatus === 'PAID' : s.status === status)));
    const items = list.slice((page - 1) * pageSize, page * pageSize).map(({ trend: _t, grade: _g, ...row }) => row);
    return HttpResponse.json({ items, total: list.length, page, pageSize });
  }),
  on('getStudent', 'T', ({ params }) => {
    const s = db.current.students.find((x) => x.id === params.id);
    if (!s) return err(404, 'NOT_FOUND', 'الطالب مش موجود');
    const { trend: _t, grade: _g, ...p } = { ...profileOf(s), trend: 0, grade: 0 };
    return HttpResponse.json({ ...p, ...parentFields(p), grade: s.grade, groupId: db.current.groups.find((g) => g.name === s.groupName)?.id ?? null });
  }),
  on('createStudent', 'T', async ({ body }) => {
    const b = await body(CreateStudentRequest);
    if (db.current.students.some((s) => s.phone === b.phone)) return err(409, 'DUPLICATE_PHONE', 'الرقم ده متسجّل لطالب تاني');
    const g = db.current.groups.find((x) => x.id === b.groupId);
    const center = g ? CENTER_NAME(g.centerId ?? '') : null;
    const row = { id: 'st-' + Date.now().toString(36), name: b.name, phone: b.phone, code: 'HS-' + (5000 + db.current.students.length), centerName: center, groupName: g?.name ?? null, avgScore: null, attendanceRate: null, missingHomework: 0, paymentStatus: 'PAID' as const, status: 'REGULAR' as const };
    db.current.students.unshift({ ...row, trend: [], grade: b.grade });
    const temp = () => Math.random().toString(36).slice(2, 12);
    return HttpResponse.json({ ...row, temporaryPassword: temp(), parentTemporaryPassword: b.parentPhone ? temp() : null }, { status: 201 });
  }),
  on('listCenters', 'T', () => HttpResponse.json(db.current.centers)),
  on('listGroups', 'T', () => HttpResponse.json(db.current.groups)),
  on('scanAttendance', 'T', async ({ body }) => {
    const b = await body(ScanAttendanceRequest);
    const s = db.current.students.find((x) => x.code === b.studentCode);
    if (!s) return err(404, 'UNKNOWN_CODE', 'الكود ده مش لطالب عندك');
    const set = db.current.attendance.get(b.groupId) ?? new Set<string>();
    set.add(s.id); db.current.attendance.set(b.groupId, set);
    return HttpResponse.json({ studentName: s.name, present: true });
  }),

  /* ---------------- live ---------------- */
  on('listLive', 'any', () => HttpResponse.json(db.current.live.filter((l) => l.status !== 'ENDED'))),
  on('scheduleLive', 'T', async ({ body }) => {
    const b = await body(ScheduleLiveRequest);
    const l = { ...b, id: 'lv-' + Date.now().toString(36), meetUrl: 'https://meet.google.com/hsa-' + Math.random().toString(36).slice(2, 6), invitedCount: 214, status: 'SCHEDULED' as const };
    db.current.live.push(l); db.current.live.sort((a, z) => a.startsAt.localeCompare(z.startsAt));
    return HttpResponse.json(l, { status: 201 });
  }),
  on('startLive', 'T', ({ params }) => {
    const l = db.current.live.find((x) => x.id === params.id);
    if (!l) return err(404, 'NOT_FOUND', 'اللايف مش موجود');
    l.status = 'LIVE';
    return HttpResponse.json(l);
  }),
  on('endLive', 'T', ({ params }) => {
    const l = db.current.live.find((x) => x.id === params.id);
    if (!l) return err(404, 'NOT_FOUND', 'اللايف مش موجود');
    l.status = 'ENDED';
    const started = Date.parse(l.startsAt) < Date.now() ? Date.parse(l.startsAt) : Date.now() - 62 * 60000;
    const rec = { id: 'rec-' + Date.now().toString(36), liveSessionId: l.id, title: l.title, durationSec: Math.max(60, Math.round((Date.now() - started) / 1000)), status: 'PROCESSING' as const, progress: 0, attachedLessonId: null, createdAt: new Date().toISOString() };
    db.current.recordings.unshift(rec);
    return HttpResponse.json(rec);
  }),
  on('listRecordings', 'T', ({ url }) => {
    // Simulated transcoding: each poll moves PROCESSING recordings forward.
    db.current.recordings.forEach((r) => {
      if (r.status === 'PROCESSING') { r.progress = Math.min(100, r.progress + 9 + Math.round(Math.random() * 10)); if (r.progress >= 100) r.status = 'READY'; }
    });
    return listJson(url, db.current.recordings);
  }),
  on('attachRecording', 'T', async ({ params, body }) => {
    const r = db.current.recordings.find((x) => x.id === params.id);
    if (!r) return err(404, 'NOT_FOUND', 'التسجيل مش موجود');
    if (r.status !== 'READY') return err(409, 'NOT_READY', 'التسجيل لسه بيتجهّز');
    const b = await body(AttachRecordingRequest);
    const ch = db.current.courses.flatMap((c) => c.chapters).find((x) => x.id === b.chapterId);
    if (!ch) return err(404, 'NOT_FOUND', 'الفصل مش موجود');
    const l = { id: `${ch.id}-rec${Date.now().toString(36)}`, chapterId: ch.id, title: b.title, type: 'LIVE_RECORDING' as const, position: ch.lessons.length + 1, durationSec: r.durationSec, maxViews: 3, state: 'PUBLISHED' as const, views: 0 };
    ch.lessons.push(l); r.attachedLessonId = l.id;
    return HttpResponse.json(l, { status: 201 });
  }),

  /* ---------------- assessment ---------------- */
  on('listExams', 'any', ({ user, url }) => listJson(url, db.current.exams.filter((e) => user.role !== 'STUDENT' || e.status !== 'DRAFT').map(examSummary))),
  on('createExam', 'T', async ({ body }) => {
    const b = await body(CreateExamRequest);
    const e = { id: 'ex-' + Date.now().toString(36), title: b.title, courseId: b.courseId, opensAt: b.opensAt, durationMin: b.durationMin, questionIds: b.questionIds, status: (b.publish === false ? 'DRAFT' : 'SCHEDULED') as 'DRAFT' | 'SCHEDULED', submissions: 0, avgScore: null, of: 2184 };
    db.current.exams.unshift(e);
    return HttpResponse.json(examSummary(e), { status: 201 });
  }),
  on('questionBank', 'T', ({ url }) => listJson(url, db.current.questions)),
  on('examResults', 'T', ({ params }) => {
    const e = db.current.exams.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'الامتحان مش موجود');
    const labels = ['أقل من 50', '50 – 64', '65 – 74', '75 – 84', '85 – 100'];
    return HttpResponse.json({
      exam: examSummary(e), distribution: (e.dist ?? [0, 0, 0, 0, 0]).map((count, i) => ({ bucket: labels[i]!, count })),
      top: (e.top ?? []).map(([studentName, score]) => ({ studentName, score })),
      hardest: (e.hardest ?? []).map(([questionText, correctRate]) => ({ questionText, correctRate })),
    });
  }),
  on('startAttempt', 'S', ({ params }) => {
    const e = db.current.exams.find((x) => x.id === params.id);
    if (!e) return err(404, 'NOT_FOUND', 'الامتحان مش موجود');
    if (e.status !== 'OPEN') return err(409, 'NOT_OPEN', 'الامتحان مش مفتوح دلوقتي');
    const attemptId = 'at-' + Date.now().toString(36);
    const endsAt = new Date(Date.now() + e.durationMin * 60000).toISOString();
    db.current.attempts.set(attemptId, { examId: e.id, endsAt });
    const questions = e.questionIds.map((id) => db.current.questions.find((q) => q.id === id)!).map(({ correctIndex: _c, ...q }) => q);
    return HttpResponse.json({ attemptId, endsAt, questions }, { status: 201 });
  }),
  on('submitAttempt', 'S', async ({ params, body }) => {
    const a = db.current.attempts.get(params.id!);
    if (!a) return err(404, 'NOT_FOUND', 'المحاولة مش موجودة');
    const b = await body(SubmitAttemptRequest);
    const e = db.current.exams.find((x) => x.id === a.examId)!;
    const review = e.questionIds.map((id) => {
      const q = db.current.questions.find((x) => x.id === id)!;
      return { questionId: q.id, text: q.text, choices: q.choices, chosen: b.answers.find((x) => x.questionId === id)?.choiceIndex ?? null, correct: q.correctIndex };
    });
    db.current.attempts.delete(params.id!);
    return HttpResponse.json({ score: review.filter((r) => r.chosen === r.correct).length, max: review.length, review });
  }),

  /* ---------------- billing ---------------- */
  on('listPayments', 'T', ({ url }) => {
    const method = url.searchParams.get('method'), status = url.searchParams.get('status');
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1)), pageSize = Math.min(100, Number(url.searchParams.get('pageSize') ?? 25));
    const list = db.current.payments.filter((p) => (!method || p.method === method) && (!status || p.status === status));
    return HttpResponse.json({ items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pageSize });
  }),
  on('recordPayment', 'T', async ({ body }) => {
    const b = await body(RecordPaymentRequest);
    const s = db.current.students.find((x) => x.id === b.studentId);
    if (!s) return err(404, 'NOT_FOUND', 'الطالب مش موجود');
    const c = b.courseId ? db.current.courses.find((x) => x.id === b.courseId) : null;
    const p = { id: 'TX-' + (90413 + db.current.payments.length), studentId: s.id, studentName: s.name, courseTitle: c?.title ?? null, centerName: s.centerName, amountPiastres: b.amountPiastres, method: b.method, status: 'PAID' as const, paidAt: new Date().toISOString() };
    db.current.payments.unshift(p);
    s.paymentStatus = 'PAID';
    db.current.summary.collectedPiastres += b.amountPiastres;
    db.current.summary.pendingPiastres = Math.max(0, db.current.summary.pendingPiastres - b.amountPiastres);
    return HttpResponse.json(p, { status: 201 });
  }),
  on('billingSummary', 'T', () => HttpResponse.json(db.current.summary)),
  on('listCodeBatches', 'T', () => HttpResponse.json(db.current.batches)),
  on('createCodeBatch', 'T', async ({ body }) => {
    const b = await body(CreateCodeBatchRequest);
    const c = db.current.courses.find((x) => x.id === b.courseId);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس مش موجود');
    const batch = { id: 'B-' + (1125 + db.current.batches.length), courseTitle: c.title, valuePiastres: b.valuePiastres, count: b.count, used: 0, createdAt: new Date().toISOString() };
    db.current.batches.unshift(batch);
    return HttpResponse.json(batch, { status: 201 });
  }),
  on('wallet', 'S', () => HttpResponse.json(db.current.wallet)),
  on('redeemCode', 'S', async ({ body }) => {
    const b = await body(RedeemCodeRequest);
    const code = b.code.trim().toUpperCase();
    if (!db.current.redeemable.has(code)) return err(404, 'INVALID_CODE', 'الكود ده مش صح أو اتستخدم قبل كده');
    db.current.redeemable.delete(code);
    const w = db.current.wallet;
    w.balancePiastres += 45000;
    w.transactions.unshift({ id: 'w' + Date.now(), label: 'شحن بكود ' + code, amountPiastres: 45000, at: new Date().toISOString() });
    return HttpResponse.json(w);
  }),
  on('payDue', 'P', async ({ params, user, body }) => {
    const d = db.current.dues.find((x) => x.id === params.id);
    if (!d || !user.children.some((k) => k.id === d.childId)) return err(404, 'NOT_FOUND', 'المصاريف دي مش موجودة');
    const { method } = await body(PayDueRequest);
    db.current.dues = db.current.dues.filter((x) => x !== d);
    const kid = user.children.find((k) => k.id === d.childId)!;
    return HttpResponse.json({ id: 'TX-' + Date.now().toString(36), studentId: kid.id, studentName: kid.name, courseTitle: d.label, centerName: 'مدينة نصر', amountPiastres: d.amountPiastres, method, status: 'PAID', paidAt: new Date().toISOString() });
  }),

  /* ---------------- reporting ---------------- */
  on('teacherDashboard', 'T', () => {
    const s = db.current.summary, next = db.current.live.find((l) => l.status !== 'ENDED') ?? null;
    const risk = db.current.students.filter((x) => x.status !== 'REGULAR').sort((a, z) => (a.avgScore ?? 0) - (z.avgScore ?? 0)).slice(0, 5);
    const dash: TeacherDashboard = {
      activeStudents: db.current.students.length, newStudentsThisWeek: 86, attendanceRate: 87, lateHomework: 42,
      monthRevenuePiastres: s.monthRevenuePiastres, revenueDeltaPct: 14, revenueByMonth: s.monthly, nextLive: next,
      today: [
        { time: '4:00م', title: 'حصة الثلاثاء، الكهربية', subtitle: 'سنتر حلوان، 96 طالب', kind: 'CENTER', done: true },
        { time: '7:00م', title: 'لايف: الألكينات وتفاعلات الإضافة', subtitle: 'جوجل ميت، مجموعة مدينة نصر، 214 طالب', kind: 'LIVE', done: false },
        { time: '9:30م', title: 'تصحيح امتحان الهيدروكربونات', subtitle: '1,588 تسليم، 312 مستني مراجعة', kind: 'DEADLINE', done: false },
      ],
      atRisk: risk.map((x) => ({ studentId: x.id, name: x.name, reason: (x.missingHomework ? `${x.missingHomework} واجبات ناقصة، ` : '') + `متوسط ${x.avgScore}%`, centerName: x.centerName })),
      recentPayments: db.current.payments.slice(0, 5).map((p) => ({ id: p.id, studentName: p.studentName, courseTitle: p.courseTitle, amountPiastres: p.amountPiastres, method: p.status === 'PENDING' ? 'PENDING' : p.method, paidAt: p.paidAt })),
    };
    return HttpResponse.json(dash);
  }),
  on('studentHome', 'S', () => {
    const exam = db.current.exams.find((e) => e.status === 'SCHEDULED');
    const home: StudentHome = {
      continueLesson: { lessonId: 'org-l5', courseTitle: 'الكيمياء العضوية', title: 'الألكينات وتفاعلات الإضافة', progressPct: 40 },
      courses: db.current.courses.filter((c) => db.current.enrolled.includes(c.id)).map((c, i) => ({ id: c.id, title: c.title, progressPct: [62, 38][i] ?? 0, coverSymbol: c.coverSymbol, coverColor: c.coverColor })),
      nextExam: exam ? { examId: exam.id, title: exam.title, opensAt: exam.opensAt, durationMin: exam.durationMin } : null,
      homework: myHomework(USERS.student.id).sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt)).slice(0, 6).map(({ id, title, courseTitle, dueAt, done }) => ({ id, title, courseTitle, dueAt, done })),
      rank: (() => { const r = ranking(USERS.student.id); return { position: r.me?.position ?? r.of, of: r.of, points: r.me?.points ?? 0 }; })(),
      walletBalancePiastres: db.current.wallet.balancePiastres,
    };
    return HttpResponse.json(home);
  }),
  on('parentWeekly', 'P', ({ params, user }) => {
    const child = user.children.find((k) => k.id === params.childId);
    if (!child) return err(404, 'NOT_FOUND', 'الابن ده مش مربوط بحسابك');
    const maryam = child.id === 'st-2';
    const months = ['يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر'];
    const trend = maryam ? [88, 90, 91, 93, 95, 94] : [70, 74, 72, 78, 75, 76];
    const r: ParentWeekly = {
      child, attendance: maryam ? { attended: 3, total: 3 } : { attended: 2, total: 3 },
      scores: trend.map((score, i) => ({ label: months[i]!, score, max: 100 })),
      homework: maryam ? { done: 5, total: 5 } : { done: 3, total: 5 },
      teacherNote: maryam ? 'مريم من أحسن الطلاب في المجموعة، محتاجة بس تركّز شوية في مسائل التحليل الكهربي قبل امتحان الخميس.' : 'عمر غاب حصة الإثنين وعليه واجبين متأخرين. مستواه كويس لما بيحضر، ياريت نتابع معاه الأسبوع ده.',
      dues: db.current.dues.filter((d) => d.childId === child.id).map(({ childId: _c, ...d }) => d),
    };
    return HttpResponse.json(r);
  }),
  ...launchHandlers,
  ...featureHandlers,
  ...paymentHandlers,
];

function CENTER_NAME(id: string) { return db.current.centers.find((c) => c.id === id)?.name ?? null; }
