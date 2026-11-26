import { z } from 'zod';
import { Id, IsoDate, Piastres } from './common';
import { LiveSession } from './learning';

/** Read models (reporting domain). */
export const TeacherDashboard = z.object({
  activeStudents: z.number().int(), newStudentsThisWeek: z.number().int(),
  attendanceRate: z.number(), lateHomework: z.number().int(),
  monthRevenuePiastres: Piastres, revenueDeltaPct: z.number(),
  revenueByMonth: z.array(z.object({ month: z.string(), amountPiastres: Piastres })),
  nextLive: LiveSession.nullable(),
  today: z.array(z.object({ time: z.string(), title: z.string(), subtitle: z.string(), kind: z.enum(['CENTER', 'LIVE', 'DEADLINE']), done: z.boolean() })),
  atRisk: z.array(z.object({ studentId: Id, name: z.string(), reason: z.string(), centerName: z.string().nullable() })),
  recentPayments: z.array(z.object({ id: Id, studentName: z.string(), courseTitle: z.string().nullable(), amountPiastres: Piastres, method: z.string(), paidAt: IsoDate })),
});
export type TeacherDashboard = z.infer<typeof TeacherDashboard>;

export const StudentHome = z.object({
  continueLesson: z.object({ lessonId: Id, courseTitle: z.string(), title: z.string(), progressPct: z.number() }).nullable(),
  courses: z.array(z.object({ id: Id, title: z.string(), progressPct: z.number(), coverSymbol: z.string(), coverColor: z.string() })),
  nextExam: z.object({ examId: Id, title: z.string(), opensAt: IsoDate, durationMin: z.number().int() }).nullable(),
  homework: z.array(z.object({ id: Id, title: z.string(), courseTitle: z.string(), dueAt: IsoDate, done: z.boolean() })),
  rank: z.object({ position: z.number().int(), of: z.number().int(), points: z.number().int() }),
  walletBalancePiastres: Piastres,
});
export type StudentHome = z.infer<typeof StudentHome>;

export const ParentWeekly = z.object({
  child: z.object({ id: Id, name: z.string(), grade: z.string() }),
  attendance: z.object({ attended: z.number().int(), total: z.number().int() }),
  scores: z.array(z.object({ label: z.string(), score: z.number(), max: z.number() })),
  homework: z.object({ done: z.number().int(), total: z.number().int() }),
  teacherNote: z.string().nullable(),
  dues: z.array(z.object({ id: Id, label: z.string(), amountPiastres: Piastres, dueAt: IsoDate })),
});
export type ParentWeekly = z.infer<typeof ParentWeekly>;

export const Leaderboard = z.object({
  me: z.object({ position: z.number().int(), points: z.number().int() }),
  of: z.number().int(),
  rows: z.array(z.object({ position: z.number().int(), studentId: Id, name: z.string(), points: z.number().int(), me: z.boolean() })),
  rules: z.array(z.object({ label: z.string(), points: z.number().int() })),
});
export type Leaderboard = z.infer<typeof Leaderboard>;
