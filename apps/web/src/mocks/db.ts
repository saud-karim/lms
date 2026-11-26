/**
 * In-memory seed data for the MSW mock API. Mirrors the chosen prototype (demo/proposal-c2.html):
 * teacher أ/ أحمد سامي, 2,740 students across المعادي / مدينة نصر / الدقي / حلوان / أونلاين,
 * November revenue 212,400 ج. All money is integer piastres, all dates ISO-8601 UTC.
 */
import type {
  BillingSummary, Center, Chapter, CourseDetail, Group, LiveSession, Payment, PaymentMethod, Recording,
  SessionUser, StudentProfile, StudentRow, StudentStatus,
} from '@hessa/contracts';
import { buildFeatures } from './features-db';

const P = (pounds: number) => Math.round(pounds * 100);
const now = () => Date.now();
const iso = (ms: number) => new Date(ms).toISOString();
const days = (d: number) => iso(now() + d * 86400000);

export const TENANT = { id: 'tn-1', name: 'منصة أ/ أحمد سامي', slug: 'ahmed-samy', brandColor: '#2238C9' };
export const DEMO_PASSWORD = 'demo123';

export const USERS: Record<'teacher' | 'student' | 'parent', SessionUser> = {
  teacher: { id: 'u-t1', name: 'أ/ أحمد سامي', phone: '01001234567', role: 'OWNER', tenant: TENANT, mustChangePassword: false, children: [] },
  student: { id: 'st-2', name: 'مريم خالد', phone: '01119023345', role: 'STUDENT', tenant: TENANT, mustChangePassword: false, children: [] },
  parent: {
    id: 'u-p1', name: 'خالد عبد الرحمن', phone: '01005557788', role: 'PARENT', tenant: TENANT, mustChangePassword: false,
    children: [{ id: 'st-2', name: 'مريم خالد', grade: '3 ث' }, { id: 'st-omar', name: 'عمر خالد', grade: '1 ث' }],
  },
};

export const CENTERS: Center[] = [
  { id: 'c-maadi', name: 'المعادي', address: 'شارع 9، المعادي', studentsCount: 742 },
  { id: 'c-nasr', name: 'مدينة نصر', address: 'عباس العقاد، مدينة نصر', studentsCount: 688 },
  { id: 'c-dokki', name: 'الدقي', address: 'شارع التحرير، الدقي', studentsCount: 512 },
  { id: 'c-helwan', name: 'حلوان', address: 'شارع منصور، حلوان', studentsCount: 386 },
  { id: 'c-online', name: 'أونلاين', address: 'أونلاين', studentsCount: 412 },
];
export const GROUPS: Group[] = [
  { id: 'g1', centerId: 'c-maadi', name: 'مجموعة السبت 4م', schedule: 'السبت 4:00م', studentsCount: 96 },
  { id: 'g2', centerId: 'c-nasr', name: 'مجموعة الأحد 7م', schedule: 'الأحد 7:00م', studentsCount: 118 },
  { id: 'g3', centerId: 'c-dokki', name: 'مجموعة الإثنين 5م', schedule: 'الإثنين 5:00م', studentsCount: 84 },
  { id: 'g4', centerId: 'c-helwan', name: 'مجموعة الثلاثاء 4م', schedule: 'الثلاثاء 4:00م', studentsCount: 96 },
];

/* ---------------- students (14 named + generated up to 2,740) ---------------- */
type Seed = [name: string, center: string, group: string, avg: number, att: number, late: boolean, hw: number, risk: 'high' | 'mid' | 'none', phone: string, trend: number[]];
const NAMED: Seed[] = [
  ['يوسف محمود', 'المعادي', 'مجموعة السبت 4م', 58, 61, true, 4, 'high', '01004827731', [72, 68, 64, 60, 55, 58]],
  ['مريم خالد', 'مدينة نصر', 'مجموعة الأحد 7م', 94, 98, false, 0, 'none', '01119023345', [88, 90, 91, 93, 95, 94]],
  ['عمر طارق', 'الدقي', 'مجموعة الإثنين 5م', 63, 70, false, 3, 'high', '01225401189', [75, 71, 70, 66, 61, 63]],
  ['سلمى عادل', 'حلوان', 'مجموعة الثلاثاء 4م', 81, 90, false, 1, 'none', '01063308812', [76, 78, 80, 79, 83, 81]],
  ['زياد حسن', 'المعادي', 'مجموعة السبت 4م', 69, 74, true, 2, 'mid', '01552186604', [70, 72, 69, 67, 70, 69]],
  ['نور الهدى سمير', 'أونلاين', 'أونلاين', 88, 93, false, 0, 'none', '01147710293', [80, 84, 85, 86, 90, 88]],
  ['كريم أشرف', 'مدينة نصر', 'مجموعة الأحد 7م', 52, 55, true, 5, 'high', '01276634410', [66, 61, 58, 54, 50, 52]],
  ['حبيبة وليد', 'الدقي', 'مجموعة الإثنين 5م', 91, 96, false, 0, 'none', '01098842276', [85, 87, 90, 89, 92, 91]],
  ['آدم إبراهيم', 'حلوان', 'مجموعة الثلاثاء 4م', 74, 80, false, 1, 'mid', '01503129947', [78, 77, 75, 73, 74, 74]],
  ['فرح مصطفى', 'أونلاين', 'أونلاين', 86, 89, false, 0, 'none', '01124507718', [82, 83, 84, 86, 85, 86]],
  ['مازن رامي', 'المعادي', 'مجموعة الأربع 6م', 66, 68, false, 3, 'mid', '01280973352', [73, 70, 68, 67, 64, 66]],
  ['رنا شريف', 'مدينة نصر', 'مجموعة الأحد 7م', 97, 100, false, 0, 'none', '01017765509', [93, 95, 96, 96, 98, 97]],
  ['سيف الدين علي', 'الدقي', 'مجموعة الإثنين 5م', 71, 77, true, 2, 'mid', '01536642081', [69, 72, 74, 70, 72, 71]],
  ['ملك هشام', 'حلوان', 'مجموعة الثلاثاء 4م', 84, 92, false, 0, 'none', '01152398846', [79, 80, 83, 82, 85, 84]],
];
const FIRST = ['أحمد', 'محمد', 'سارة', 'هنا', 'علي', 'ياسين', 'جنى', 'ليلى', 'مصطفى', 'خالد', 'روان', 'تقى', 'عبد الله', 'منة', 'إياد', 'نادين', 'حمزة', 'جودي', 'مالك', 'شهد'];
const LAST = ['حسام', 'مجدي', 'فؤاد', 'السيد', 'عبد الحميد', 'رمضان', 'شوقي', 'الشريف', 'نبيل', 'عاطف', 'سعيد', 'منير', 'صلاح', 'جمال'];
const GROUP_OF: Record<string, string> = { 'المعادي': 'مجموعة السبت 4م', 'مدينة نصر': 'مجموعة الأحد 7م', 'الدقي': 'مجموعة الإثنين 5م', 'حلوان': 'مجموعة الثلاثاء 4م', 'أونلاين': 'أونلاين' };

type StudentRec = StudentRow & { trend: number[]; grade: string };
const statusOf = (r: Seed[7]): StudentStatus => (r === 'high' ? 'AT_RISK' : r === 'mid' ? 'FOLLOW_UP' : 'REGULAR');

function buildStudents(): StudentRec[] {
  const out: StudentRec[] = NAMED.map((s, i) => ({
    id: i === 1 ? 'st-2' : `st-${i + 1}`, name: s[0], phone: s[8], code: `HS-${2041 + i}`,
    centerName: s[1], groupName: s[2], avgScore: s[3], attendanceRate: s[4], missingHomework: s[6],
    paymentStatus: s[5] ? 'LATE' : 'PAID', status: statusOf(s[7]), trend: s[9], grade: '3 ث',
  }));
  // Fill to 2,740 so totals, counts and pagination are real: 38 at risk, 214 late payers overall.
  let atRisk = out.filter((s) => s.status === 'AT_RISK').length;
  let late = out.filter((s) => s.paymentStatus === 'LATE').length;
  for (let i = out.length; i < 2740; i++) {
    const center = CENTERS[i % 5]!.name;
    const avg = 60 + ((i * 37) % 39);
    const isRisk = atRisk < 38 && i % 71 === 0;
    const isLate = !isRisk && late < 214 && i % 12 === 5;
    if (isRisk) atRisk++;
    if (isLate) late++;
    out.push({
      id: `st-${i + 1}`, name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
      phone: `010${String(10000000 + ((i * 7919) % 89999999)).padStart(8, '0')}`, code: `HS-${2041 + i}`,
      centerName: center, groupName: GROUP_OF[center] ?? null, avgScore: isRisk ? 50 + (i % 9) : avg,
      attendanceRate: isRisk ? 55 + (i % 8) : 70 + ((i * 13) % 30), missingHomework: isRisk ? 3 + (i % 3) : i % 9 === 0 ? 1 : 0,
      paymentStatus: isLate ? 'LATE' : 'PAID', status: isRisk ? 'AT_RISK' : i % 97 === 3 ? 'FOLLOW_UP' : 'REGULAR',
      trend: [avg, avg + 2, avg - 1, avg + 1, avg, avg].map((v) => Math.min(100, v)), grade: '3 ث',
    });
  }
  return out;
}

/* ---------------- catalog ---------------- */
type L = [title: string, type: 'VIDEO' | 'PDF' | 'EXAM' | 'LIVE_RECORDING', durMin: number | null, views: number];
function course(id: string, title: string, sym: string, color: string, state: 'PUBLISHED' | 'DRAFT', students: number, price: number, rating: number | null, rev: number, chapters: [string, L[]][]): CourseDetail {
  let lessonId = 0;
  const chs: Chapter[] = chapters.map(([t, ls], ci) => ({
    id: `${id}-ch${ci + 1}`, courseId: id, title: t, position: ci + 1,
    lessons: ls.map(([lt, ty, d, v], li) => ({
      id: `${id}-l${++lessonId}`, chapterId: `${id}-ch${ci + 1}`, title: lt, type: ty, position: li + 1,
      durationSec: d === null ? null : d * 60, maxViews: 3, state: 'PUBLISHED', views: v,
    })),
  }));
  return {
    id, title, grade: '3 ث', coverSymbol: sym, coverColor: color, pricePiastres: P(price), billing: 'MONTHLY', state,
    studentsCount: students, lessonsCount: chs.reduce((a, c) => a + c.lessons.length, 0), rating, monthRevenuePiastres: P(rev),
    updatedAt: days(-1), description: '', chapters: chs,
  };
}
function buildCourses(): CourseDetail[] {
  return [
    course('org', 'الكيمياء العضوية', 'C₆H₆', '#2238C9', 'PUBLISHED', 2184, 450, 4.9, 98300, [
      ['مقدمة في الكيمياء العضوية', [['يعني إيه مركب عضوي؟', 'VIDEO', 24, 2105], ['الروابط والتهجين sp, sp², sp³', 'VIDEO', 38, 1987], ['واجب: الصيغ البنائية', 'EXAM', null, 1760]]],
      ['الهيدروكربونات', [['الألكانات وتسميتها', 'VIDEO', 41, 1922], ['الألكينات وتفاعلات الإضافة', 'VIDEO', 46, 1804], ['الألكاينات والأستيلين', 'VIDEO', 33, 1650], ['امتحان الهيدروكربونات', 'EXAM', null, 1588]]],
      ['مشتقات الهيدروكربونات', [['الكحولات', 'VIDEO', 39, 1402], ['الأحماض الكربوكسيلية', 'VIDEO', 44, 1210], ['الإسترات', 'VIDEO', 29, 980], ['ملف: ملخص المشتقات', 'PDF', null, 1630]]],
    ]),
    course('elec', 'الكيمياء الكهربية', 'Zn²⁺', '#141A33', 'PUBLISHED', 1960, 400, 4.8, 72400, [
      ['الخلايا الجلفانية', [['فكرة الخلية الجلفانية', 'VIDEO', 35, 1840], ['جهد الاختزال القياسي', 'VIDEO', 42, 1712], ['واجب: حساب ق.د.ك', 'EXAM', null, 1530]]],
      ['التحليل الكهربي', [['قوانين فاراداي', 'VIDEO', 48, 1390], ['الطلاء الكهربي', 'VIDEO', 27, 1205]]],
    ]),
    course('ana', 'الكيمياء التحليلية', 'pH', '#17A884', 'PUBLISHED', 846, 350, 4.7, 29600, [
      ['الأحماض والقواعد', [['مفهوم برونستد ولوري', 'VIDEO', 32, 812], ['الرقم الهيدروجيني', 'VIDEO', 36, 790], ['واجب: حساب pH', 'EXAM', null, 701]]],
      ['المعايرة', [['المعايرة والأدلة', 'VIDEO', 40, 655], ['مسائل المعايرة', 'EXAM', null, 590]]],
    ]),
    course('eq', 'الاتزان الكيميائي', 'Kc', '#F4B73F', 'DRAFT', 0, 400, null, 0, [
      ['الاتزان في التفاعلات', [['التفاعلات الانعكاسية', 'VIDEO', 31, 0], ['قاعدة لوشاتلييه', 'VIDEO', 37, 0]]],
      ['الاتزان الأيوني', [['تأين الأحماض الضعيفة', 'VIDEO', 40, 0]]],
    ]),
    course('rev', 'مراجعة ليلة الامتحان', '100', '#E8553A', 'DRAFT', 0, 250, null, 0, [['أهم 100 سؤال', [['أسئلة العضوية المتكررة', 'EXAM', null, 0]]]]),
  ];
}

/* ---------------- live ---------------- */
function buildLive(): LiveSession[] {
  return [
    { id: 'lv-1', title: 'الألكينات وتفاعلات الإضافة', courseId: 'org', startsAt: iso(now() + (2 * 3600 + 13 * 60 + 40) * 1000), durationMin: 90, meetUrl: 'https://meet.google.com/hsa-kmya-731', audience: 'مجموعة مدينة نصر', invitedCount: 214, status: 'SCHEDULED', recordAutomatically: true },
    { id: 'lv-2', title: 'حل امتحان الكهربية', courseId: 'elec', startsAt: days(2), durationMin: 90, meetUrl: 'https://meet.google.com/qnt-elec-208', audience: 'كل المجموعات', invitedCount: 1960, status: 'SCHEDULED', recordAutomatically: true },
    { id: 'lv-3', title: 'أسئلة الأحماض والقواعد', courseId: 'ana', startsAt: days(4), durationMin: 60, meetUrl: 'https://meet.google.com/ana-phx-115', audience: 'أونلاين', invitedCount: 412, status: 'SCHEDULED', recordAutomatically: true },
  ];
}
function buildRecordings(): Recording[] {
  return [
    { id: 'rec-1', liveSessionId: 'old-1', title: 'مراجعة الهيدروكربونات', durationSec: 6130, status: 'READY', progress: 100, attachedLessonId: 'org-l4', createdAt: days(-4) },
    { id: 'rec-2', liveSessionId: 'old-2', title: 'حل أسئلة جهد الاختزال', durationSec: 3511, status: 'READY', progress: 100, attachedLessonId: null, createdAt: days(-7) },
    { id: 'rec-3', liveSessionId: 'old-3', title: 'الكحولات: التحضير والخواص', durationSec: 4904, status: 'READY', progress: 100, attachedLessonId: 'org-l8', createdAt: days(-10) },
    { id: 'rec-4', liveSessionId: 'old-4', title: 'قوانين فاراداي بالأمثلة', durationSec: 3902, status: 'READY', progress: 100, attachedLessonId: 'elec-l4', createdAt: days(-13) },
  ];
}

/* ---------------- assessment ---------------- */
export type QRec = { id: string; text: string; choices: string[]; difficulty: 'EASY' | 'MEDIUM' | 'HARD'; chapterTitle: string | null; correctIndex: number };
const QUESTIONS: QRec[] = [
  ['ناتج إضافة HBr على البروبين حسب قاعدة ماركونيكوف:', ['1-برومو بروبان', '2-برومو بروبان', '1،2-ثنائي برومو بروبان', 'بروبان'], 1, 'EASY', 'الألكينات'],
  ['الرابطة اللي بتتكسر في تفاعلات الإضافة على الألكين:', ['سيجما', 'باي', 'هيدروجينية', 'أيونية'], 1, 'EASY', 'الألكينات'],
  ['عدد روابط سيجما في جزيء الإيثاين C₂H₂:', ['2', '3', '4', '5'], 1, 'MEDIUM', 'الألكاينات'],
  ['الصيغة العامة للألكانات الحلقية:', ['CₙH₂ₙ₊₂', 'CₙH₂ₙ', 'CₙH₂ₙ₋₂', 'CₙHₙ'], 1, 'MEDIUM', 'الألكانات'],
  ['عند هدرجة 1 مول بنزين هدرجة تامة بيلزم:', ['1 مول H₂', '2 مول H₂', '3 مول H₂', '6 مول H₂'], 2, 'HARD', 'البنزين'],
  ['أي من دول بيكوّن راسب أحمر مع محلول كلوريد النحاس (I) النشادري؟', ['الإيثين', 'الإيثاين', 'الإيثان', 'البنزين'], 1, 'HARD', 'الألكاينات'],
  ['تسمية المركب CH₃–CH(CH₃)–CH₃ حسب الأيوباك:', ['بيوتان', '2-ميثيل بروبان', 'أيزو بنتان', '1-ميثيل بروبان'], 1, 'EASY', 'الألكانات'],
  ['نوع التهجين في ذرة الكربون في جزيء الإيثين:', ['sp', 'sp²', 'sp³', 'dsp²'], 1, 'MEDIUM', 'الألكينات'],
  ['الغاز الناتج من تفاعل كربيد الكالسيوم مع الماء:', ['الميثان', 'الإيثين', 'الأسيتيلين', 'البروبين'], 2, 'EASY', 'الألكاينات'],
  ['المركب اللي بيحصل له تفاعل استبدال أسهل من الإضافة:', ['البروبين', 'البنزين', 'الإيثاين', 'البيوتين'], 1, 'HARD', 'البنزين'],
].map(([text, choices, ok, d, ch], i) => ({ id: `q${i + 1}`, text: text as string, choices: choices as string[], correctIndex: ok as number, difficulty: d as QRec['difficulty'], chapterTitle: ch as string }));

export type ExamRec = {
  id: string; title: string; courseId: string; opensAt: string; durationMin: number; questionIds: string[];
  status: 'DRAFT' | 'SCHEDULED' | 'OPEN' | 'CLOSED'; submissions: number; avgScore: number | null; of: number;
  dist?: number[]; top?: [string, number][]; hardest?: [string, number][];
};
function buildExams(): ExamRec[] {
  const qs = (n: number) => QUESTIONS.slice(0, Math.min(n, QUESTIONS.length)).map((q) => q.id);
  return [
    { id: 'quiz-alk', title: 'كويز الألكينات', courseId: 'org', opensAt: iso(now() - 3600000), durationMin: 10, questionIds: ['q1', 'q2', 'q8', 'q3', 'q9', 'q5'], status: 'OPEN', submissions: 612, avgScore: null, of: 2184 },
    { id: 'e2', title: 'امتحان الخلايا الجلفانية', courseId: 'elec', opensAt: iso(now() - 1200000), durationMin: 40, questionIds: qs(10), status: 'OPEN', submissions: 612, avgScore: null, of: 1960 },
    { id: 'e3', title: 'شامل الكيمياء العضوية', courseId: 'org', opensAt: days(1), durationMin: 60, questionIds: qs(10), status: 'SCHEDULED', submissions: 0, avgScore: null, of: 2184 },
    { id: 'e1', title: 'امتحان الهيدروكربونات', courseId: 'org', opensAt: days(-4), durationMin: 45, questionIds: qs(10), status: 'CLOSED', submissions: 1588, avgScore: 71, of: 2184, dist: [118, 236, 402, 478, 354],
      top: [['رنا شريف', 100], ['مريم خالد', 97], ['حبيبة وليد', 97], ['نور الهدى سمير', 93], ['ملك هشام', 90]],
      hardest: [['أي من المركبات دي بيعمل تفاعل إضافة مع ماء البروم ويزيل لونه؟', 34], ['عند هدرجة 1 مول بنزين هدرجة تامة بيلزم:', 41]] },
    { id: 'e4', title: 'كويز الأحماض الكربوكسيلية', courseId: 'org', opensAt: days(-8), durationMin: 20, questionIds: qs(10), status: 'CLOSED', submissions: 1702, avgScore: 78, of: 2184, dist: [64, 140, 380, 610, 508],
      top: [['رنا شريف', 100], ['فرح مصطفى', 100], ['مريم خالد', 93], ['سلمى عادل', 93], ['حبيبة وليد', 87]],
      hardest: [['ناتج تفاعل حمض الأسيتيك مع الإيثانول في وجود حمض الكبريتيك المركز:', 41]] },
    { id: 'e5', title: 'اختبار الرقم الهيدروجيني', courseId: 'ana', opensAt: days(-11), durationMin: 30, questionIds: qs(10), status: 'CLOSED', submissions: 744, avgScore: 74, of: 846, dist: [40, 98, 190, 240, 176],
      top: [['نور الهدى سمير', 100], ['فرح مصطفى', 95], ['حبيبة وليد', 90], ['ملك هشام', 90], ['آدم إبراهيم', 85]],
      hardest: [['محلول تركيز أيون الهيدروجين فيه 10⁻³ مول/لتر، قيمة الـ pOH:', 38]] },
  ];
}

/* ---------------- billing ---------------- */
function pay(id: string, name: string, studentId: string, course: string | null, center: string | null, amount: number, method: PaymentMethod, status: Payment['status'], minsAgo: number): Payment {
  return { id, studentId, studentName: name, courseTitle: course, centerName: center, amountPiastres: P(amount), method, status, paidAt: iso(now() - minsAgo * 60000) };
}
function buildPayments(): Payment[] {
  return [
    pay('TX-90412', 'رنا شريف', 'st-12', 'الكيمياء العضوية، نوفمبر', 'مدينة نصر', 450, 'VODAFONE_CASH', 'PAID', 12),
    pay('TX-90408', 'آدم إبراهيم', 'st-9', 'الكيمياء الكهربية', 'حلوان', 400, 'CARD', 'PAID', 60),
    pay('TX-90401', 'زياد حسن', 'st-5', 'الكيمياء العضوية، نوفمبر', 'المعادي', 450, 'CASH', 'PENDING', 7200),
    pay('TX-90397', 'فرح مصطفى', 'st-10', 'الكيمياء الكهربية', 'أونلاين', 400, 'FAWRY', 'PAID', 1260),
    pay('TX-90390', 'سلمى عادل', 'st-4', 'حصة السنتر، حلوان', 'حلوان', 120, 'CASH', 'PAID', 1500),
    pay('TX-90384', 'حبيبة وليد', 'st-8', 'الكيمياء العضوية، نوفمبر', 'الدقي', 450, 'VODAFONE_CASH', 'PAID', 1700),
    pay('TX-90377', 'يوسف محمود', 'st-1', 'الكيمياء العضوية، نوفمبر', 'المعادي', 450, 'CASH', 'PENDING', 8000),
    pay('TX-90371', 'نور الهدى سمير', 'st-6', 'الكيمياء التحليلية', 'أونلاين', 350, 'CARD', 'PAID', 2600),
    pay('TX-90366', 'ملك هشام', 'st-14', 'مذكرة الترم الأول', 'حلوان', 120, 'CODE', 'PAID', 2900),
    pay('TX-90360', 'كريم أشرف', 'st-7', 'الكيمياء العضوية، نوفمبر', 'مدينة نصر', 450, 'VODAFONE_CASH', 'PENDING', 9000),
    pay('TX-90352', 'مازن رامي', 'st-11', 'الكيمياء الكهربية', 'المعادي', 400, 'FAWRY', 'REFUNDED', 4300),
    pay('TX-90349', 'مريم خالد', 'st-2', 'الكيمياء الكهربية', 'مدينة نصر', 400, 'WALLET', 'PAID', 11000),
  ];
}
function buildSummary(): BillingSummary {
  return {
    monthRevenuePiastres: P(212400), collectedPiastres: P(194050), pendingPiastres: P(18350), lastMonthRevenuePiastres: P(186000),
    byCenter: [['المعادي', 61200], ['مدينة نصر', 58900], ['الدقي', 39400], ['حلوان', 24700], ['أونلاين', 28200]].map(([name, v]) => ({ name: name as string, amountPiastres: P(v as number) })),
    byMethod: [['VODAFONE_CASH', 78300], ['FAWRY', 41200], ['CARD', 36500], ['CASH', 56400]].map(([m, v]) => ({ method: m as PaymentMethod, amountPiastres: P(v as number) })),
    monthly: [['يونيو', 148000], ['يوليو', 161000], ['أغسطس', 173000], ['سبتمبر', 179000], ['أكتوبر', 186000], ['نوفمبر', 212400]].map(([m, v]) => ({ month: m as string, amountPiastres: P(v as number) })),
    nextPayout: { amountPiastres: P(176900), date: '2026-12-01T08:00:00.000Z', bankLast4: '4821' },
  };
}

/* ---------------- parent dues ---------------- */
export type Due = { id: string; childId: string; label: string; amountPiastres: number; dueAt: string };
const buildDues = (): Due[] => [
  { id: 'd1', childId: 'st-2', label: 'الكيمياء العضوية، ديسمبر', amountPiastres: P(450), dueAt: '2026-12-01T08:00:00.000Z' },
  { id: 'd2', childId: 'st-omar', label: 'العلوم المتكاملة، ديسمبر', amountPiastres: P(300), dueAt: '2026-12-01T08:00:00.000Z' },
  { id: 'd3', childId: 'st-omar', label: 'مذكرة الترم الأول', amountPiastres: P(120), dueAt: days(-3) },
];

export function createDb() {
  return {
    centers: CENTERS.map((c) => ({ ...c })),
    groups: GROUPS.map((g) => ({ ...g })),
    students: buildStudents(),
    courses: buildCourses(),
    live: buildLive(),
    recordings: buildRecordings(),
    questions: QUESTIONS.map((q) => ({ ...q })),
    exams: buildExams(),
    attempts: new Map<string, { examId: string; endsAt: string }>(),
    payments: buildPayments(),
    summary: buildSummary(),
    batches: [
      { id: 'B-1124', courseTitle: 'الكيمياء العضوية', valuePiastres: P(450), count: 200, used: 143, createdAt: days(-1) },
      { id: 'B-1118', courseTitle: 'الكيمياء الكهربية', valuePiastres: P(400), count: 150, used: 150, createdAt: days(-7) },
      { id: 'B-1103', courseTitle: 'الكيمياء التحليلية', valuePiastres: P(350), count: 100, used: 61, createdAt: days(-22) },
    ],
    wallet: {
      balancePiastres: P(650),
      transactions: [
        { id: 'w1', label: 'شحن بكود', amountPiastres: P(450), at: days(-7) },
        { id: 'w2', label: 'اشتراك الكيمياء الكهربية', amountPiastres: -P(400), at: days(-7) },
        { id: 'w3', label: 'شحن فودافون كاش', amountPiastres: P(600), at: days(-23) },
      ],
    },
    redeemable: new Set(['HSA-7K2Q-91XD', 'HSA-M4TP-02LC', 'HSA-Q8VA-55RE']),
    dues: buildDues(),
    attendance: new Map<string, Set<string>>(),
    ...buildFeatures(),
  };
}
export type Db = ReturnType<typeof createDb>;
export const db: { current: Db } = { current: createDb() };
export const resetDb = () => { db.current = createDb(); };

export function profileOf(s: StudentRec): StudentProfile {
  const months = ['يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر'];
  const n = parseInt(s.id.replace(/\D/g, ''), 10) || 1;
  return {
    ...s, parentName: 'ولي أمر ' + s.name.split(' ')[0], parentPhone: '0100' + String(1000000 + n * 7).slice(-7), joinedAt: '2026-09-01T08:00:00.000Z',
    scores: s.trend.map((v, i) => ({ label: months[i]!, score: v, max: 100 })),
    attendance: Array.from({ length: 30 }, (_, i) => ({ date: days(-30 + i), present: (i * 37 + n * 11) % 100 <= (s.attendanceRate ?? 90) })),
    payments: [['نوفمبر', s.paymentStatus === 'PAID'], ['أكتوبر', true], ['سبتمبر', true]].filter(([, paid]) => paid).map(([m], i) => ({ id: `${s.id}-p${i}`, amountPiastres: P(450), method: 'الكيمياء العضوية، ' + m, paidAt: days(-30 * i) })),
  };
}
export type { StudentRec };
