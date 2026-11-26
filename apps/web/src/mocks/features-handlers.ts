import { HttpResponse } from 'msw';
import {
  ChangePasswordRequest, CreateHomeworkRequest, LessonProgressRequest, SendMessageRequest, StartConversationRequest, SubmitHomeworkRequest,
  type ConversationSummary, type ConversationThread, type MessageRecipient, type LessonPlayer, type LessonProgressState, type SessionUser, type StudentHomework, type TeacherHomework,
} from '@hessa/contracts';
import { db, DEMO_PASSWORD, USERS } from './db';
import type { MockConversation, MockHomework, MockProgress } from './features-db';
import { err, on } from './handler-kit';
import { listJson } from './launch-handlers';

const isT = (u: SessionUser) => u.role === 'OWNER' || u.role === 'ASSISTANT';
const now = () => new Date().toISOString();

/* ---------- communication ---------- */
function summary(u: SessionUser, c: MockConversation): ConversationSummary {
  const t = isT(u);
  const last = c.messages.at(-1);
  const readAt = t ? c.teacherReadAt : c.participantReadAt;
  return {
    id: c.id, subject: c.subject,
    counterpart: t ? { id: c.participantId, name: c.participantName, role: c.participantRole } : { id: c.teacherId, name: 'أ/ أحمد سامي', role: 'TEACHER' },
    lastMessage: last ? { body: last.body, at: last.at, mine: last.authorId === u.id } : null,
    unread: c.messages.filter((m) => m.authorId !== u.id && (t ? m.authorId === c.participantId : true) && (!readAt || m.at > readAt)).length,
  };
}
const visible = (u: SessionUser) => db.current.conversations.filter((c) => isT(u) || c.participantId === u.id);
function thread(u: SessionUser, c: MockConversation): ConversationThread {
  if (isT(u)) c.teacherReadAt = now(); else c.participantReadAt = now();
  return { conversation: summary(u, c), messages: c.messages.map((m) => ({ ...m, mine: m.authorId === u.id })) };
}
function post(u: SessionUser, c: MockConversation, body: string) {
  const m = { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), authorId: u.id, authorName: u.name, body, at: now() };
  c.messages.push(m);
  if (isT(u)) c.teacherReadAt = m.at; else c.participantReadAt = m.at;
  return { ...m, mine: true };
}

/* ---------- homework ---------- */
const courseTitle = (id: string) => db.current.courses.find((c) => c.id === id)?.title ?? '';
const teacherHw = (h: MockHomework): TeacherHomework => ({
  id: h.id, courseId: h.courseId, courseTitle: courseTitle(h.courseId), title: h.title, description: h.description, dueAt: h.dueAt,
  submissions: h.submissions, assigned: h.assigned, late: h.dueAt < now(),
});
const studentHw = (h: MockHomework, sid: string): StudentHomework => {
  const at = h.submittedBy.get(sid) ?? null;
  return { id: h.id, courseTitle: courseTitle(h.courseId), title: h.title, description: h.description, dueAt: h.dueAt, done: !!at, submittedAt: at, overdue: !at && h.dueAt < now() };
};
export const myHomework = (sid: string) => db.current.homework.filter((h) => db.current.enrolled.includes(h.courseId)).map((h) => studentHw(h, sid));

/* ---------- lessons ---------- */
function findLesson(id: string) {
  for (const c of db.current.courses) for (const ch of c.chapters) { const l = ch.lessons.find((x) => x.id === id); if (l) return { c, ch, l }; }
  return null;
}
const state = (p: MockProgress | undefined, maxViews: number | null): LessonProgressState => ({
  views: p?.views ?? 0, viewsLeft: maxViews === null ? null : Math.max(0, maxViews - (p?.views ?? 0)),
  positionSec: p?.positionSec ?? 0, progressPct: p?.progressPct ?? 0, completed: p?.completed ?? false,
});

/* ---------- leaderboard ---------- */
export function ranking(meId: string) {
  const rows = [...db.current.leaderboard].sort((a, b) => b.points - a.points).map((r, i) => ({ ...r, position: i + 1, me: r.studentId === meId }));
  const me = rows.find((r) => r.me);
  return { rows, me, of: 2740 };
}

function recipients(search: string): MessageRecipient[] {
  const parent = USERS.parent;
  const all: MessageRecipient[] = [
    { id: parent.id, name: parent.name, role: 'PARENT', detail: 'ولي أمر ' + parent.children.map((k) => k.name).join('، ') },
    ...db.current.students.map((s) => ({ id: s.id, name: s.name, role: 'STUDENT' as const, detail: s.code })),
  ];
  const q = search.trim().toLowerCase();
  return all.filter((r) => !q || `${r.name} ${r.detail}`.toLowerCase().includes(q)).slice(0, 20);
}

export const featureHandlers = [
  on('messageRecipients', 'T', ({ url }) => HttpResponse.json(recipients(url.searchParams.get('search') ?? ''))),
  on('listConversations', 'any', ({ user, url }) =>
    listJson(url, visible(user).map((c) => summary(user, c)).sort((a, b) => (b.lastMessage?.at ?? '').localeCompare(a.lastMessage?.at ?? '')))),
  on('startConversation', 'any', async ({ user, body }) => {
    const b = await body(StartConversationRequest);
    let c: MockConversation | undefined;
    if (isT(user)) {
      if (!b.participantId) return err(400, 'PARTICIPANT_REQUIRED', 'اختار الطالب أو ولي الأمر');
      const s = recipients('').find((x) => x.id === b.participantId) ?? db.current.students.find((x) => x.id === b.participantId);
      if (!s) return err(404, 'NOT_FOUND', 'المستخدم غير موجود');
      c = db.current.conversations.find((x) => x.participantId === s.id);
      c ??= { id: 'cv-' + Date.now().toString(36), subject: b.subject, teacherId: user.id, participantId: s.id, participantName: s.name, participantRole: 'role' in s && s.role === 'PARENT' ? 'PARENT' : 'STUDENT', messages: [], teacherReadAt: null, participantReadAt: null };
    } else {
      c = db.current.conversations.find((x) => x.participantId === user.id);
      c ??= { id: 'cv-' + Date.now().toString(36), subject: b.subject, teacherId: 'u-t1', participantId: user.id, participantName: user.name, participantRole: user.role === 'PARENT' ? 'PARENT' : 'STUDENT', messages: [], teacherReadAt: null, participantReadAt: null };
    }
    if (!db.current.conversations.includes(c)) db.current.conversations.unshift(c);
    post(user, c, b.body);
    return HttpResponse.json(thread(user, c), { status: 201 });
  }),
  on('getConversation', 'any', ({ user, params }) => {
    const c = visible(user).find((x) => x.id === params.id);
    return c ? HttpResponse.json(thread(user, c)) : err(404, 'NOT_FOUND', 'المحادثة غير موجودة');
  }),
  on('sendMessage', 'any', async ({ user, params, body }) => {
    const c = visible(user).find((x) => x.id === params.id);
    if (!c) return err(404, 'NOT_FOUND', 'المحادثة غير موجودة');
    const b = await body(SendMessageRequest);
    return HttpResponse.json(post(user, c, b.body), { status: 201 });
  }),
  on('listNotifications', 'any', ({ user }) => {
    const items = db.current.notifications[user.id] ?? [];
    return HttpResponse.json({ items: [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), unread: items.filter((n) => !n.read).length });
  }),
  on('readNotification', 'any', ({ user, params }) => {
    const n = (db.current.notifications[user.id] ?? []).find((x) => x.id === params.id);
    if (!n) return err(404, 'NOT_FOUND', 'الإشعار غير موجود');
    n.read = true;
    return new HttpResponse(null, { status: 204 });
  }),
  on('readAllNotifications', 'any', ({ user }) => {
    for (const n of db.current.notifications[user.id] ?? []) n.read = true;
    return new HttpResponse(null, { status: 204 });
  }),

  on('listHomework', 'T', ({ url }) => listJson(url, [...db.current.homework].sort((a, b) => b.dueAt.localeCompare(a.dueAt)).map(teacherHw))),
  on('createHomework', 'T', async ({ body }) => {
    const b = await body(CreateHomeworkRequest);
    const c = db.current.courses.find((x) => x.id === b.courseId);
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    const h: MockHomework = { id: 'hw' + Date.now().toString(36), courseId: c.id, title: b.title, description: b.description, dueAt: b.dueAt, assigned: c.studentsCount, submissions: 0, submittedBy: new Map() };
    db.current.homework.unshift(h);
    return HttpResponse.json(teacherHw(h), { status: 201 });
  }),
  on('myHomework', 'S', ({ user }) => HttpResponse.json(myHomework(user.id).sort((a, b) => a.dueAt.localeCompare(b.dueAt)))),
  on('submitHomework', 'S', async ({ user, params, body }) => {
    const h = db.current.homework.find((x) => x.id === params.id && db.current.enrolled.includes(x.courseId));
    if (!h) return err(404, 'NOT_FOUND', 'الواجب غير موجود');
    await body(SubmitHomeworkRequest);
    if (h.submittedBy.has(user.id)) return err(409, 'HOMEWORK_ALREADY_SUBMITTED', 'الواجب ده اتسلّم قبل كده');
    h.submittedBy.set(user.id, now());
    h.submissions += 1;
    return HttpResponse.json(studentHw(h, user.id));
  }),

  on('getLesson', 'S', ({ params }) => {
    const f = findLesson(params.id!);
    if (!f || !db.current.enrolled.includes(f.c.id)) return err(404, 'NOT_FOUND', 'الدرس غير موجود');
    const r: LessonPlayer = {
      lesson: { id: f.l.id, title: f.l.title, type: f.l.type, durationSec: f.l.durationSec, maxViews: f.l.maxViews, mediaUrl: null },
      course: { id: f.c.id, title: f.c.title }, chapter: { id: f.ch.id, title: f.ch.title },
      siblings: f.ch.lessons.map((l) => ({ id: l.id, title: l.title, type: l.type, durationSec: l.durationSec, completed: !!db.current.progress.get(l.id)?.completed })),
      progress: state(db.current.progress.get(f.l.id), f.l.maxViews),
    };
    return HttpResponse.json(r);
  }),
  on('lessonProgress', 'S', async ({ params, body }) => {
    const f = findLesson(params.id!);
    if (!f || !db.current.enrolled.includes(f.c.id)) return err(404, 'NOT_FOUND', 'الدرس غير موجود');
    const b = await body(LessonProgressRequest);
    const p = db.current.progress.get(f.l.id) ?? { views: 0, positionSec: 0, progressPct: 0, completed: false };
    if (b.newView && f.l.maxViews !== null && p.views >= f.l.maxViews) return err(409, 'VIEW_LIMIT_REACHED', 'خلصت عدد المشاهدات المسموحة للدرس ده');
    const dur = f.l.durationSec ?? 0;
    const pos = dur ? Math.min(dur, b.positionSec) : b.positionSec;
    const pct = dur ? Math.min(100, Math.round((pos / dur) * 100)) : b.completed ? 100 : 0;
    const completed = p.completed || b.completed || pct >= 90;
    const next = { views: p.views + (b.newView ? 1 : 0), positionSec: Math.max(p.positionSec, pos), progressPct: completed ? 100 : Math.max(p.progressPct, pct), completed };
    db.current.progress.set(f.l.id, next);
    return HttpResponse.json(state(next, f.l.maxViews));
  }),

  on('leaderboard', 'S', ({ user }) => {
    const r = ranking(user.id);
    return HttpResponse.json({
      me: { position: r.me?.position ?? r.of, points: r.me?.points ?? 0 }, of: r.of,
      rows: r.rows.map(({ studentId, name, points, position, me }) => ({ studentId, name, points, position, me })),
      rules: [
        { label: 'كل إجابة صح في امتحان', points: 10 }, { label: 'كل درس تخلّصه', points: 5 },
        { label: 'واجب متسلّم في ميعاده', points: 20 }, { label: 'واجب متسلّم متأخر', points: 5 },
      ],
    });
  }),

  on('store', 'S', () => HttpResponse.json({
    balancePiastres: db.current.wallet.balancePiastres,
    courses: db.current.courses.filter((c) => c.state === 'PUBLISHED' && !db.current.enrolled.includes(c.id)).map((c) => ({
      id: c.id, title: c.title, grade: c.grade, description: c.description, coverSymbol: c.coverSymbol, coverColor: c.coverColor,
      pricePiastres: c.pricePiastres, billing: c.billing, lessonsCount: c.chapters.reduce((a, ch) => a + ch.lessons.length, 0),
    })),
  })),
  on('buyCourse', 'S', ({ params }) => {
    const c = db.current.courses.find((x) => x.id === params.courseId && x.state === 'PUBLISHED');
    if (!c) return err(404, 'NOT_FOUND', 'الكورس غير موجود');
    const w = db.current.wallet;
    if (db.current.enrolled.includes(c.id)) return HttpResponse.json({ courseId: c.id, alreadyOwned: true, chargedPiastres: 0, balancePiastres: w.balancePiastres });
    if (w.balancePiastres < c.pricePiastres) return err(409, 'INSUFFICIENT_BALANCE', 'رصيد المحفظة مش كفاية، اشحني الأول');
    w.balancePiastres -= c.pricePiastres;
    w.transactions.unshift({ id: 'w' + Date.now(), label: 'اشتراك ' + c.title, amountPiastres: -c.pricePiastres, at: now() });
    db.current.enrolled.push(c.id);
    return HttpResponse.json({ courseId: c.id, alreadyOwned: false, chargedPiastres: c.pricePiastres, balancePiastres: w.balancePiastres });
  }),

  on('changePassword', 'any', async ({ user, body }) => {
    const b = await body(ChangePasswordRequest);
    if (b.oldPassword !== (db.current.passwords.get(user.id) ?? DEMO_PASSWORD)) return err(400, 'WRONG_PASSWORD', 'كلمة السر الحالية مش صحيحة');
    db.current.passwords.set(user.id, b.newPassword);
    return new HttpResponse(null, { status: 204 });
  }),
];
