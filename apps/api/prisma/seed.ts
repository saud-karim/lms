/* eslint-disable no-console */
/**
 * Demo seed for «حصّة». Idempotent: deletes the demo tenant (cascade) and its seeded users first.
 * Run: pnpm --filter @hessa/api db:seed   (requires DATABASE_URL and an applied migration)
 */
import { randomBytes } from 'node:crypto';
import { Center, Course, Group, PaymentMethod, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { cairoDateOnly, cairoParts, cairoWallToUtc, DAY_MS, startOfCairoMonth } from '../src/shared/time';
import { CENTERS, COURSES, FIRST_NAMES, LAST_NAMES, QUESTIONS } from './seed-data';

const prisma = new PrismaClient();

// Deterministic PRNG so every seed produces the same academy.
let state = 20261126;
const rand = (): number => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min: number, max: number): number => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];
const shuffle = <T>(xs: T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

const TEACHER_PHONE = '01000000001';
const MARIAM_PHONE = '01000000002';
const PARENT_PHONE = '01000000003';
const OMAR_PHONE = '01000000004';
const ASSISTANT_PHONE = '01000000005';
const STUDENT_COUNT = 120;
const MONTH_TARGETS_EGP = [151_300, 164_800, 178_250, 189_600, 198_900, 212_400]; // 5 months ago → this month

const studentPhone = (i: number) => `01${['0', '1', '2', '5'][i % 4]}${String(30_000_000 + i).padStart(8, '0')}`;

async function main(): Promise<void> {
  const now = new Date();
  const today = cairoParts(now);
  const at = (daysFromToday: number, hour: number, minute = 0): Date => {
    const d = cairoParts(new Date(now.getTime() + daysFromToday * DAY_MS));
    return cairoWallToUtc(d.year, d.month, d.day, hour, minute);
  };

  // ── reset ──
  const otherPhones = Array.from({ length: STUDENT_COUNT }, (_, i) => studentPhone(i));
  await prisma.tenant.deleteMany({ where: { slug: 'ahmed-samy' } });
  await prisma.user.deleteMany({ where: { phone: { in: [TEACHER_PHONE, MARIAM_PHONE, PARENT_PHONE, OMAR_PHONE, ASSISTANT_PHONE, ...otherPhones] } } });

  const passwordHash = await bcrypt.hash('demo123', 10);

  // ── tenancy & identity ──
  const tenant = await prisma.tenant.create({
    data: { name: 'أ/ أحمد سامي — كيمياء', slug: 'ahmed-samy', brandColor: '#2238C9', subject: 'كيمياء', payoutBankLast4: '4821' },
  });
  const tenantId = tenant.id;
  const mkUser = (name: string, phone: string) => prisma.user.create({ data: { name, phone, passwordHash } });

  const teacher = await mkUser('أحمد سامي', TEACHER_PHONE);
  const assistant = await mkUser('منى عبدالعزيز', ASSISTANT_PHONE);
  await prisma.membership.create({ data: { tenantId, userId: teacher.id, role: 'OWNER', createdAt: at(-400, 10) } });
  await prisma.membership.create({ data: { tenantId, userId: assistant.id, role: 'ASSISTANT', createdAt: at(-300, 10) } });

  interface S { id: string; name: string; grade: string; skill: number; presence: number }
  const students: S[] = [];
  const addStudent = async (name: string, phone: string, grade: string, skill: number, presence: number, joinedDaysAgo: number) => {
    const u = await mkUser(name, phone);
    await prisma.membership.create({
      data: { tenantId, userId: u.id, role: 'STUDENT', grade, studentCode: `H-${1001 + students.length}`, createdAt: at(-joinedDaysAgo, 12) },
    });
    const s = { id: u.id, name, grade, skill, presence };
    students.push(s);
    return s;
  };

  const mariam = await addStudent('مريم خالد', MARIAM_PHONE, '3 ث', 0.86, 0.94, 200);
  const omar = await addStudent('عمر خالد', OMAR_PHONE, '1 ث', 0.72, 0.88, 120);
  for (let i = 0; students.length < STUDENT_COUNT; i++) {
    const roll = rand();
    // ~12% weak (AT_RISK), ~10% irregular attendance, the rest regular.
    const skill = roll < 0.12 ? 0.3 + rand() * 0.25 : 0.6 + rand() * 0.38;
    const presence = rand() < 0.1 ? 0.45 + rand() * 0.2 : 0.75 + rand() * 0.25;
    const name = `${FIRST_NAMES[i % FIRST_NAMES.length]} ${pick(LAST_NAMES)}`;
    await addStudent(name, studentPhone(i), rand() < 0.85 ? '3 ث' : '2 ث', skill, presence, i < 9 ? int(0, 6) : int(10, 330));
  }

  const parent = await mkUser('خالد عبدالحميد', PARENT_PHONE);
  await prisma.membership.create({ data: { tenantId, userId: parent.id, role: 'PARENT', createdAt: at(-200, 12) } });
  await prisma.parentLink.createMany({
    data: [{ tenantId, parentId: parent.id, studentId: mariam.id }, { tenantId, parentId: parent.id, studentId: omar.id }],
  });

  // ── attendance: centers & groups ──
  const centers: Center[] = [];
  for (const c of CENTERS) centers.push(await prisma.center.create({ data: { tenantId, ...c } }));
  const groupDefs: { center: number; name: string; days: number[]; time: string }[] = [
    { center: 0, name: 'المعادي — مجموعة السبت', days: [6, 2], time: '16:00' },
    { center: 0, name: 'المعادي — مجموعة الأحد', days: [0, 3], time: '18:00' },
    { center: 1, name: 'مدينة نصر — مجموعة أ', days: [6, 2], time: '13:00' },
    { center: 1, name: 'مدينة نصر — مجموعة ب', days: [1, 4], time: '17:00' },
    { center: 2, name: 'الدقي — مجموعة الإثنين', days: [1, 4], time: '15:00' },
    { center: 3, name: 'حلوان — مجموعة الأحد', days: [0, 3], time: '14:00' },
    { center: 4, name: 'أونلاين — مجموعة المساء', days: [3], time: '20:00' },
  ];
  const groups: Group[] = [];
  for (const g of groupDefs) {
    groups.push(await prisma.group.create({ data: { tenantId, centerId: centers[g.center].id, name: g.name, grade: '3 ث', days: g.days, startTime: g.time } }));
  }
  const groupOf = new Map<string, number>();
  students.forEach((s, i) => groupOf.set(s.id, s === mariam ? 0 : s === omar ? 3 : i % groups.length));
  await prisma.groupMember.createMany({ data: students.map((s) => ({ tenantId, groupId: groups[groupOf.get(s.id)!].id, studentId: s.id })) });

  const attendance: { tenantId: string; groupId: string; studentId: string; date: Date; present: boolean }[] = [];
  for (let back = 56; back >= 1; back--) {
    const day = new Date(now.getTime() - back * DAY_MS);
    const wd = cairoParts(day).weekday;
    groupDefs.forEach((g, gi) => {
      if (!g.days.includes(wd)) return;
      for (const s of students) {
        if (groupOf.get(s.id) !== gi) continue;
        attendance.push({ tenantId, groupId: groups[gi].id, studentId: s.id, date: cairoDateOnly(day), present: rand() < s.presence });
      }
    });
  }
  await prisma.attendanceRecord.createMany({ data: attendance, skipDuplicates: true }); // day stepping can hit the same Cairo date twice around DST/midnight

  // ── catalog ──
  const courseRows: Course[] = [];
  const lessonIds: string[][] = [];
  const lessonDuration = new Map<string, number | null>();
  const chapterIds: string[][] = [];
  for (const [ci, c] of COURSES.entries()) {
    const course = await prisma.course.create({
      data: {
        tenantId, title: c.title, grade: '3 ث', description: c.description, pricePiastres: c.pricePiastres, billing: c.billing,
        state: c.state, coverSymbol: c.symbol, coverColor: c.color, rating: c.rating, createdAt: at(-300 + ci * 40, 10),
      },
    });
    courseRows.push(course);
    lessonIds.push([]);
    chapterIds.push([]);
    for (const [chi, ch] of c.chapters.entries()) {
      const chapter = await prisma.chapter.create({ data: { tenantId, courseId: course.id, title: ch.title, position: chi + 1 } });
      chapterIds[ci].push(chapter.id);
      for (const [li, title] of ch.lessons.entries()) {
        const isPdf = li === ch.lessons.length - 1 && chi % 2 === 1;
        const lesson = await prisma.lesson.create({
          data: {
            tenantId, chapterId: chapter.id, title, position: li + 1, type: isPdf ? 'PDF' : 'VIDEO',
            durationSec: isPdf ? null : int(25, 75) * 60, maxViews: isPdf ? null : 3, state: c.state === 'DRAFT' && chi > 0 ? 'DRAFT' : 'PUBLISHED',
          },
        });
        lessonIds[ci].push(lesson.id);
        lessonDuration.set(lesson.id, lesson.durationSec);
      }
    }
  }
  const published = [0, 1, 2];

  // ── enrollment ──
  const enrolled = new Map<string, number[]>();
  for (const s of students) {
    const courses = s === mariam ? [0, 1, 2] : s === omar ? [2] : shuffle(published).slice(0, int(1, 3)).sort();
    enrolled.set(s.id, courses);
  }
  await prisma.enrollment.createMany({
    data: students.flatMap((s) => enrolled.get(s.id)!.map((ci) => ({ tenantId, courseId: courseRows[ci].id, studentId: s.id, source: pick(['PURCHASE', 'PURCHASE', 'CODE', 'MANUAL'] as const) }))),
  });
  const progress: { tenantId: string; lessonId: string; studentId: string; views: number; positionSec: number; progressPct: number; completed: boolean; lastViewedAt: Date }[] = [];
  for (const s of students) {
    for (const ci of enrolled.get(s.id)!) {
      const ls = lessonIds[ci];
      const done = s === mariam ? Math.ceil(ls.length * (ci === 0 ? 0.6 : 0.4)) : int(0, ls.length);
      for (let li = 0; li < Math.min(ls.length, done + 1); li++) {
        const completed = li < done;
        const progressPct = completed ? 100 : int(10, 80);
        const duration = lessonDuration.get(ls[li]) ?? null;
        // completed lessons restart from 0; in-progress videos resume where the student stopped
        const positionSec = !completed && duration ? Math.round((duration * progressPct) / 100) : 0;
        progress.push({
          tenantId, lessonId: ls[li], studentId: s.id, views: completed ? int(1, 3) : 1, positionSec, progressPct, completed,
          lastViewedAt: new Date(now.getTime() - (done - li) * DAY_MS - int(0, 3600) * 1000 - (s === mariam && ci === 0 ? 0 : DAY_MS)),
        });
      }
    }
  }
  await prisma.lessonProgress.createMany({ data: progress });

  // ── assessment ──
  const questionIds: string[][] = [[], [], [], []];
  for (const q of QUESTIONS) {
    const row = await prisma.question.create({
      data: { tenantId, courseId: courseRows[q.course].id, chapterTitle: q.chapter, text: q.text, choices: q.choices, correctIndex: q.correct, difficulty: q.difficulty },
    });
    questionIds[q.course].push(row.id);
  }
  const examDefs = [
    { title: 'امتحان الهيدروكربونات — الشهري', course: 0, opensAt: at(-12, 18), closesAt: at(-11, 18), duration: 30, attemptRate: 0.9 },
    { title: 'كويز الخلايا الجلفانية', course: 1, opensAt: at(0, Math.max(0, today.hour - 2)), closesAt: at(1, 23), duration: 20, attemptRate: 0.35 },
    { title: 'امتحان التحليل الكمي و pH', course: 2, opensAt: at(3, 19), closesAt: at(4, 19), duration: 40, attemptRate: 0 },
  ];
  for (const e of examDefs) {
    const exam = await prisma.exam.create({
      data: { tenantId, courseId: courseRows[e.course].id, title: e.title, opensAt: e.opensAt, closesAt: e.closesAt, durationMin: e.duration, state: 'PUBLISHED' },
    });
    const qids = questionIds[e.course];
    await prisma.examQuestion.createMany({ data: qids.map((questionId, i) => ({ tenantId, examId: exam.id, questionId, position: i + 1 })) });
    const qCorrect = qids.map((_, i) => QUESTIONS.filter((q) => q.course === e.course)[i].correct);
    for (const s of students) {
      // مريم leaves the open quiz untaken so the demo student can sit it.
      if (!enrolled.get(s.id)!.includes(e.course) || (s === mariam && e.course === 1) || rand() >= e.attemptRate) continue;
      const score = clamp(Math.round(qids.length * (s.skill + (rand() - 0.5) * 0.2)), 0, qids.length);
      const right = new Set(shuffle(qids.map((_, i) => i)).slice(0, score));
      const startedAt = new Date(Math.min(e.opensAt.getTime() + int(5, 600) * 60_000, now.getTime() - 60_000));
      const attempt = await prisma.attempt.create({
        data: {
          tenantId, examId: exam.id, studentId: s.id, startedAt, endsAt: new Date(startedAt.getTime() + e.duration * 60_000),
          submittedAt: new Date(startedAt.getTime() + int(8, e.duration) * 60_000), score, max: qids.length,
        },
      });
      await prisma.attemptAnswer.createMany({
        data: qids.map((questionId, i) => ({
          tenantId, attemptId: attempt.id, questionId, correct: right.has(i),
          choiceIndex: right.has(i) ? qCorrect[i] : (qCorrect[i] + 1 + int(0, 2)) % 4,
        })),
      });
    }
  }

  // ── live ──
  await prisma.liveSession.create({
    data: {
      tenantId, courseId: courseRows[0].id, title: 'الألكينات', startsAt: at(0, 19), durationMin: 90, meetUrl: 'https://meet.google.com/hsa-alkn-019',
      audience: 'طلاب الكيمياء العضوية — 3 ث', invitedCount: students.filter((s) => enrolled.get(s.id)!.includes(0)).length, status: 'SCHEDULED', recordAutomatically: true,
    },
  });
  const pastLive = [
    { title: 'مراجعة الألكانات', course: 0, days: -7, durationSec: 5_220, attachTo: { course: 0, chapter: 0 } },
    { title: 'حل مسائل خلية دانيال', course: 1, days: -3, durationSec: 4_380, attachTo: null },
  ];
  for (const p of pastLive) {
    const startsAt = at(p.days, 19);
    const session = await prisma.liveSession.create({
      data: {
        tenantId, courseId: courseRows[p.course].id, title: p.title, startsAt, durationMin: 90, meetUrl: `https://meet.google.com/hsa-${randomBytes(2).toString('hex')}-past`,
        audience: `طلاب ${COURSES[p.course].title}`, invitedCount: 80, status: 'ENDED', recordAutomatically: true,
        startedAt: startsAt, endedAt: new Date(startsAt.getTime() + p.durationSec * 1000),
      },
    });
    let attachedLessonId: string | null = null;
    if (p.attachTo) {
      const chapterId = chapterIds[p.attachTo.course][p.attachTo.chapter];
      const position = (await prisma.lesson.count({ where: { chapterId } })) + 1;
      const lesson = await prisma.lesson.create({
        data: { tenantId, chapterId, title: `تسجيل: ${p.title}`, type: 'LIVE_RECORDING', position, durationSec: p.durationSec, maxViews: null, state: 'PUBLISHED' },
      });
      attachedLessonId = lesson.id;
    }
    await prisma.recording.create({
      data: { tenantId, liveSessionId: session.id, title: p.title, durationSec: p.durationSec, processingMs: 20_000, attachedLessonId, createdAt: new Date(session.endedAt!.getTime() + 60_000) },
    });
  }

  // ── billing: payments (6 months), targets in جنيه converted to piastres ──
  const methods: PaymentMethod[] = ['VODAFONE_CASH', 'VODAFONE_CASH', 'VODAFONE_CASH', 'FAWRY', 'FAWRY', 'CASH', 'CASH', 'CARD', 'WALLET', 'CODE'];
  const payments: { tenantId: string; studentId: string; courseId: string | null; centerId: string | null; amountPiastres: number; method: PaymentMethod; status: 'PAID' | 'PENDING'; paidAt: Date }[] = [];
  MONTH_TARGETS_EGP.forEach((targetEgp, idx) => {
    const back = 5 - idx;
    const start = startOfCairoMonth(now, back);
    const end = back === 0 ? now : startOfCairoMonth(now, back - 1);
    const target = targetEgp * 100;
    let total = 0;
    while (total < target) {
      const s = pick(students);
      const ci = pick(enrolled.get(s.id)!);
      let amount = pick([COURSES[ci].pricePiastres, COURSES[ci].pricePiastres, 15_000, 35_000, 50_000]);
      if (target - total < amount + 5_000) amount = target - total;
      total += amount;
      payments.push({
        tenantId, studentId: s.id, courseId: courseRows[ci].id, centerId: centers[groupDefs[groupOf.get(s.id)!].center].id,
        amountPiastres: amount, method: pick(methods), status: 'PAID', paidAt: new Date(start.getTime() + rand() * (end.getTime() - start.getTime())),
      });
    }
  });
  for (let i = 0; i < 6; i++) {
    const s = pick(students);
    payments.push({ tenantId, studentId: s.id, courseId: courseRows[0].id, centerId: null, amountPiastres: 25_000, method: 'FAWRY', status: 'PENDING', paidAt: new Date(now.getTime() - int(1, 72) * 3_600_000) });
  }
  await prisma.payment.createMany({ data: payments });

  // ── billing: code batches ──
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from(randomBytes(10), (b) => alphabet[b % alphabet.length]).join('');
  const batchDefs = [
    { course: 0, value: 25_000, count: 100, used: 64, daysAgo: 40 },
    { course: 1, value: 25_000, count: 50, used: 18, daysAgo: 15 },
    { course: 2, value: 10_000, count: 30, used: 3, daysAgo: 2 },
  ];
  for (const [bi, b] of batchDefs.entries()) {
    const batch = await prisma.codeBatch.create({ data: { tenantId, courseId: courseRows[b.course].id, valuePiastres: b.value, count: b.count, createdAt: at(-b.daysAgo, 11) } });
    const codes = Array.from({ length: b.count }, (_, i) => ({
      tenantId, batchId: batch.id, code: bi === 0 && i < 5 ? `DEMO100${i + 1}` : genCode(),
      usedById: i >= 5 && i < 5 + b.used ? pick(students).id : null,
      usedAt: i >= 5 && i < 5 + b.used ? at(-int(0, b.daysAgo), 15) : null,
    }));
    await prisma.accessCode.createMany({ data: codes });
  }

  // ── wallet (مريم) ──
  await prisma.walletTransaction.createMany({
    data: [
      { tenantId, studentId: mariam.id, label: 'شحن فودافون كاش', amountPiastres: 50_000, at: at(-25, 13) },
      { tenantId, studentId: mariam.id, label: 'اشتراك الكيمياء الكهربية — نوفمبر', amountPiastres: -25_000, at: at(-24, 13) },
      { tenantId, studentId: mariam.id, label: 'شحن بكود 7KQ2••••', amountPiastres: 10_000, at: at(-6, 18) },
    ],
  });

  // ── dues (parent's children + some late payers) ──
  const monthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', timeZone: 'Africa/Cairo' }).format(now);
  await prisma.due.createMany({
    data: [
      { tenantId, studentId: mariam.id, label: `اشتراك ${monthName} — الكيمياء العضوية`, amountPiastres: 25_000, dueAt: at(-4, 23, 59) },
      { tenantId, studentId: mariam.id, label: 'مذكرة المراجعة النهائية', amountPiastres: 8_000, dueAt: at(6, 23, 59) },
      { tenantId, studentId: omar.id, label: `اشتراك ${monthName} — الكيمياء التحليلية`, amountPiastres: 20_000, dueAt: at(3, 23, 59) },
      ...students.slice(10, 22).map((s) => ({ tenantId, studentId: s.id, label: `اشتراك ${monthName}`, amountPiastres: 25_000, dueAt: at(-int(3, 20), 23, 59) })),
    ],
  });

  // ── communication ──
  const conv = await prisma.conversation.create({ data: { tenantId, teacherId: teacher.id, participantId: parent.id, subject: 'متابعة مريم وعمر' } });
  await prisma.message.createMany({
    data: [
      { tenantId, conversationId: conv.id, authorId: parent.id, body: 'السلام عليكم يا مستر، مريم عاملة إيه في العضوية؟', createdAt: at(-3, 20) },
      { tenantId, conversationId: conv.id, authorId: teacher.id, body: 'مريم مستواها ممتاز ومتابعة كويس، محتاجة بس تركز في مسائل الألكينات قبل امتحان الشهر.', createdAt: at(-3, 21) },
    ],
  });
  await prisma.announcement.create({
    data: { tenantId, authorId: teacher.id, courseId: courseRows[0].id, title: 'لايف الألكينات النهارده 7 مساءً', body: 'جهزوا الكشكول وأسئلة الباب الخامس.' },
  });
  await prisma.notification.createMany({
    data: [
      { tenantId, userId: mariam.id, title: 'لايف النهارده 7 م', body: 'الألكينات — الكيمياء العضوية' },
      { tenantId, userId: parent.id, title: 'مستحق متأخر', body: `اشتراك ${monthName} لمريم` },
    ],
  });

  // ── more conversations (student ↔ teacher; teacher inbox) ──
  const threads: { participant: { id: string }; subject: string; lines: [author: 'p' | 't', body: string, daysAgo: number, hour: number][] }[] = [
    { participant: mariam, subject: 'سؤال في الألكينات', lines: [
      ['p', 'مستر، في مسألة 14 في الملزمة مش فاهمة ليه الناتج فيه رابطتين؟', 2, 19],
      ['t', 'عشان الإضافة بتكسر الرابطة باي بس، الرابطة سيجما بتفضل. راجعي الدقيقة 18 في درس الإضافة.', 2, 21],
      ['t', 'ولو لسه مش واضحة اسأليني في اللايف بكرة.', 1, 9],
    ] },
    { participant: students[5], subject: 'غياب', lines: [['p', 'مستر أنا هغيب حصة السبت عشان عندي امتحان في المدرسة', 1, 16]] },
    { participant: students[8], subject: 'كود الشحن', lines: [['p', 'الكود اللي معايا بيقول مستخدم قبل كده', 1, 10], ['t', 'ابعتلي صورة الكارت وهتابعها مع السنتر', 1, 11]] },
  ];
  for (const th of threads) {
    const c = await prisma.conversation.create({ data: { tenantId, teacherId: teacher.id, participantId: th.participant.id, subject: th.subject, createdAt: at(-th.lines[0][2], th.lines[0][3] - 1) } });
    await prisma.message.createMany({
      data: th.lines.map(([who, body, d, h]) => ({ tenantId, conversationId: c.id, authorId: who === 't' ? teacher.id : th.participant.id, body, createdAt: at(-d, h) })),
    });
  }

  // ── homework (3 per published course: two past due, one upcoming) ──
  const hwTitles = ['حل أسئلة الدرس الأول', 'ورقة مسائل المراجعة', 'تلخيص الباب في ورقة'];
  for (const ci of published) {
    for (const [hi, title] of hwTitles.entries()) {
      const dueAt = at([-6, -1, 3][hi], 23, 59);
      const hw = await prisma.homework.create({
        data: { tenantId, courseId: courseRows[ci].id, title, description: 'صوّر الحل وارفعه أو اكتبه هنا.', dueAt, createdAt: new Date(dueAt.getTime() - 5 * DAY_MS) },
      });
      const subs = students
        .filter((st) => enrolled.get(st.id)!.includes(ci))
        .filter((st) => (st === mariam ? hi === 0 || (hi === 1 && ci !== 1) : hi < 2 ? rand() < 0.75 : rand() < 0.25))
        .map((st) => ({ tenantId, homeworkId: hw.id, studentId: st.id, body: 'الحل مرفق', submittedAt: new Date(dueAt.getTime() - int(1, 72) * 3_600_000) }));
      if (subs.length) await prisma.homeworkSubmission.createMany({ data: subs });
    }
  }

  // ── a published course nobody owns yet (student store) ──
  const extra = await prisma.course.create({
    data: {
      tenantId, title: 'المراجعة النهائية المكثفة', grade: '3 ث', description: 'مراجعة المنهج كله في 6 حصص قبل الامتحان.', pricePiastres: 20_000,
      billing: 'ONE_TIME', state: 'PUBLISHED', coverSymbol: 'Rv', coverColor: '#E8553D', rating: null, createdAt: at(-2, 12),
    },
  });
  const extraCh = await prisma.chapter.create({ data: { tenantId, courseId: extra.id, title: 'مراجعة العضوية', position: 1 } });
  await prisma.lesson.createMany({
    data: ['الألكانات والألكينات في ساعة', 'أسئلة الامتحانات السابقة'].map((title, i) => ({ tenantId, chapterId: extraCh.id, title, position: i + 1, type: 'VIDEO' as const, durationSec: 3600, maxViews: 3 })),
  });

  await prisma.notification.createMany({
    data: [
      { tenantId, userId: mariam.id, title: 'واجب جديد', body: 'تلخيص الباب في ورقة، الكيمياء العضوية', createdAt: at(-1, 10) },
      { tenantId, userId: mariam.id, title: 'رسالة جديدة من أحمد سامي', body: 'ولو لسه مش واضحة اسأليني في اللايف بكرة.', createdAt: at(-1, 9) },
      { tenantId, userId: mariam.id, title: 'نتيجة امتحان', body: 'درجتك في امتحان الشهر اتنشرت', createdAt: at(-4, 18), readAt: at(-4, 19) },
      { tenantId, userId: parent.id, title: 'غياب عمر', body: 'عمر غاب حصة الإثنين في السنتر', createdAt: at(-2, 18) },
      { tenantId, userId: parent.id, title: 'تقرير الأسبوع جاهز', body: 'تقرير مريم وعمر الأسبوعي متاح دلوقتي', createdAt: at(-1, 8) },
      { tenantId, userId: teacher.id, title: 'رسالة جديدة', body: 'الكود اللي معايا بيقول مستخدم قبل كده', createdAt: at(-1, 10) },
    ],
  });

  const thisMonthPaid = payments.filter((p) => p.status === 'PAID' && p.paidAt >= startOfCairoMonth(now)).reduce((s, p) => s + p.amountPiastres, 0);
  console.log(`Seeded tenant ${tenant.slug}: ${students.length} students, ${payments.length} payments, this month ${(thisMonthPaid / 100).toLocaleString('en')} EGP.`);
  console.log(`Demo logins (password demo123): teacher ${TEACHER_PHONE}, student ${MARIAM_PHONE}, parent ${PARENT_PHONE}. Demo codes: DEMO1001…DEMO1005`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
