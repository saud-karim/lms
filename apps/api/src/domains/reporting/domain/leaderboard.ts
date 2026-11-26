/** Points rules (reporting read model). Each exam point is one correct answer. */
export const POINT_RULES = {
  perCorrectAnswer: 10,
  perCompletedLesson: 5,
  perHomeworkOnTime: 20,
  perHomeworkLate: 5,
} as const;

export const POINT_RULE_LABELS: { label: string; points: number }[] = [
  { label: 'كل إجابة صح في امتحان', points: POINT_RULES.perCorrectAnswer },
  { label: 'كل درس تخلّصه', points: POINT_RULES.perCompletedLesson },
  { label: 'واجب متسلّم في ميعاده', points: POINT_RULES.perHomeworkOnTime },
  { label: 'واجب متسلّم متأخر', points: POINT_RULES.perHomeworkLate },
];

export interface PointInputs {
  studentIds: string[];
  attempts: { studentId: string; score: number }[];
  completedLessons: Map<string, number>;
  homework: { studentId: string; onTime: boolean }[];
}

/** Ranked students, highest points first; ties keep a stable order (input order). */
export function rankStudents(i: PointInputs): { studentId: string; points: number; position: number }[] {
  const points = new Map<string, number>(i.studentIds.map((id) => [id, 0]));
  const add = (id: string, n: number) => { if (points.has(id)) points.set(id, (points.get(id) ?? 0) + n); };
  for (const a of i.attempts) add(a.studentId, a.score * POINT_RULES.perCorrectAnswer);
  for (const [id, n] of i.completedLessons) add(id, n * POINT_RULES.perCompletedLesson);
  for (const h of i.homework) add(h.studentId, h.onTime ? POINT_RULES.perHomeworkOnTime : POINT_RULES.perHomeworkLate);
  const order = new Map(i.studentIds.map((id, idx) => [id, idx]));
  return [...points.entries()]
    .sort((a, b) => b[1] - a[1] || (order.get(a[0])! - order.get(b[0])!))
    .map(([studentId, p], idx) => ({ studentId, points: p, position: idx + 1 }));
}
