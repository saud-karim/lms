import type { StudentStatus } from '@hessa/contracts';

export const AT_RISK_SCORE = 60;
export const AT_RISK_ATTENDANCE = 70;
export const FOLLOW_UP_MISSING_HOMEWORK = 2;

export interface StatusInput {
  avgScore: number | null;
  attendanceRate: number | null;
  hasOverdueDue: boolean;
  missingHomework: number;
}

/**
 * Priority: AT_RISK (avg < 60 or attendance < 70) → LATE_PAYMENT (an overdue due)
 * → FOLLOW_UP (missing homework) → REGULAR. Unknown metrics (null) never trigger AT_RISK.
 */
export function deriveStudentStatus(s: StatusInput): { status: StudentStatus; reason: string | null } {
  const lowScore = s.avgScore !== null && s.avgScore < AT_RISK_SCORE;
  const lowAttendance = s.attendanceRate !== null && s.attendanceRate < AT_RISK_ATTENDANCE;
  if (lowScore || lowAttendance) {
    const reasons: string[] = [];
    if (lowScore) reasons.push(`متوسط الدرجات ${Math.round(s.avgScore!)}%`);
    if (lowAttendance) reasons.push(`الحضور ${Math.round(s.attendanceRate!)}%`);
    return { status: 'AT_RISK', reason: reasons.join(' · ') };
  }
  if (s.hasOverdueDue) return { status: 'LATE_PAYMENT', reason: 'متأخر في الدفع' };
  if (s.missingHomework >= FOLLOW_UP_MISSING_HOMEWORK) return { status: 'FOLLOW_UP', reason: `${s.missingHomework} واجبات ناقصة` };
  return { status: 'REGULAR', reason: null };
}
