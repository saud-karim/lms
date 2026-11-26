/**
 * Mock state for messages, notifications, homework, lesson progress, leaderboard and the store.
 * Spread into createDb() so resetDb() resets it between tests.
 */
import type { ChatMessage, NotificationItem } from '@hessa/contracts';

const iso = (ms: number) => new Date(ms).toISOString();
const ago = (h: number) => iso(Date.now() - h * 3600000);
const ahead = (h: number) => iso(Date.now() + h * 3600000);

export type MockConversation = {
  id: string; subject: string; teacherId: string; participantId: string; participantName: string; participantRole: 'STUDENT' | 'PARENT';
  messages: (Omit<ChatMessage, 'mine'>)[]; teacherReadAt: string | null; participantReadAt: string | null;
};
export type MockHomework = { id: string; courseId: string; title: string; description: string; dueAt: string; assigned: number; submissions: number; submittedBy: Map<string, string> };
export type MockProgress = { views: number; positionSec: number; progressPct: number; completed: boolean };

const T = { id: 'u-t1', name: 'أ/ أحمد سامي' };
const msg = (id: string, author: { id: string; name: string }, body: string, at: string) => ({ id, authorId: author.id, authorName: author.name, body, at });

export function buildFeatures() {
  const mariam = { id: 'st-2', name: 'مريم خالد' };
  const parent = { id: 'u-p1', name: 'خالد عبد الرحمن' };
  const yousef = { id: 'st-1', name: 'يوسف محمود' };
  const conversations: MockConversation[] = [
    {
      id: 'cv-1', subject: 'سؤال في الألكينات', teacherId: T.id, participantId: mariam.id, participantName: mariam.name, participantRole: 'STUDENT',
      messages: [
        msg('m1', mariam, 'مستر، في مسألة 14 في الملزمة مش فاهمة ليه الناتج فيه رابطتين؟', ago(30)),
        msg('m2', T, 'عشان الإضافة بتكسر الرابطة باي بس، الرابطة سيجما بتفضل. راجعي الدقيقة 18 في درس الإضافة.', ago(28)),
        msg('m3', T, 'ولو لسه مش واضحة اسأليني في اللايف بكرة.', ago(5)),
      ],
      teacherReadAt: ago(5), participantReadAt: ago(29),
    },
    {
      id: 'cv-2', subject: 'متابعة مريم وعمر', teacherId: T.id, participantId: parent.id, participantName: parent.name, participantRole: 'PARENT',
      messages: [
        msg('m4', parent, 'السلام عليكم يا مستر، مريم عاملة إيه في العضوية؟', ago(72)),
        msg('m5', T, 'مريم مستواها ممتاز ومتابعة كويس، محتاجة بس تركز في مسائل الألكينات قبل امتحان الشهر.', ago(70)),
      ],
      teacherReadAt: ago(70), participantReadAt: ago(71),
    },
    {
      id: 'cv-3', subject: 'غياب', teacherId: T.id, participantId: yousef.id, participantName: yousef.name, participantRole: 'STUDENT',
      messages: [msg('m6', yousef, 'مستر أنا هغيب حصة السبت عشان عندي امتحان في المدرسة', ago(3))],
      teacherReadAt: null, participantReadAt: ago(3),
    },
  ];
  const notifications: Record<string, NotificationItem[]> = {
    'st-2': [
      { id: 'n1', title: 'واجب جديد', body: 'تلخيص الباب في ورقة، الكيمياء العضوية', read: false, createdAt: ago(20) },
      { id: 'n2', title: 'رسالة جديدة من أ/ أحمد سامي', body: 'ولو لسه مش واضحة اسأليني في اللايف بكرة.', read: false, createdAt: ago(5) },
      { id: 'n3', title: 'نتيجة امتحان', body: 'درجتك في امتحان الشهر اتنشرت', read: true, createdAt: ago(96) },
    ],
    'u-p1': [
      { id: 'n4', title: 'غياب عمر', body: 'عمر غاب حصة الإثنين في السنتر', read: false, createdAt: ago(48) },
      { id: 'n5', title: 'تقرير الأسبوع جاهز', body: 'تقرير مريم وعمر الأسبوعي متاح دلوقتي', read: false, createdAt: ago(16) },
    ],
    'u-t1': [{ id: 'n6', title: 'رسالة جديدة من يوسف محمود', body: 'مستر أنا هغيب حصة السبت عشان عندي امتحان في المدرسة', read: false, createdAt: ago(3) }],
  };
  const homework: MockHomework[] = [
    { id: 'hw1', courseId: 'org', title: 'واجب الألكينات', description: 'حل أسئلة 1 لـ 15 من الملزمة.', dueAt: ahead(5), assigned: 2184, submissions: 1312, submittedBy: new Map() },
    { id: 'hw2', courseId: 'elec', title: 'واجب حساب ق.د.ك', description: 'صوّر الحل وارفعه أو اكتبه هنا.', dueAt: ahead(48), assigned: 1960, submissions: 640, submittedBy: new Map() },
    { id: 'hw3', courseId: 'org', title: 'واجب الصيغ البنائية', description: '', dueAt: ago(72), assigned: 2184, submissions: 1990, submittedBy: new Map([['st-2', ago(80)]]) },
    { id: 'hw4', courseId: 'org', title: 'واجب الألكانات', description: '', dueAt: ago(144), assigned: 2184, submissions: 2050, submittedBy: new Map([['st-2', ago(150)]]) },
    { id: 'hw5', courseId: 'ana', title: 'واجب حساب pH', description: '', dueAt: ago(24), assigned: 846, submissions: 512, submittedBy: new Map() },
  ];
  const progress = new Map<string, MockProgress>([
    ['org-l1', { views: 1, positionSec: 1440, progressPct: 100, completed: true }],
    ['org-l2', { views: 2, positionSec: 2280, progressPct: 100, completed: true }],
    ['org-l5', { views: 1, positionSec: 1104, progressPct: 40, completed: false }],
  ]);
  const leaderboard = [
    { studentId: 'st-12', name: 'رنا شريف', points: 2480 },
    { studentId: 'st-2', name: 'مريم خالد', points: 2415 },
    { studentId: 'st-8', name: 'حبيبة وليد', points: 2390 },
    { studentId: 'st-6', name: 'نور الهدى سمير', points: 2210 },
    { studentId: 'st-10', name: 'فرح مصطفى', points: 2150 },
    { studentId: 'st-14', name: 'ملك هشام', points: 2010 },
    { studentId: 'st-4', name: 'سلمى عادل', points: 1935 },
    { studentId: 'st-9', name: 'آدم إبراهيم', points: 1720 },
  ];
  return { conversations, notifications, homework, progress, leaderboard, enrolled: ['org', 'elec'], passwords: new Map<string, string>() };
}
