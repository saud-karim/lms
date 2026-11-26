import type { StudentStatus } from '@hessa/contracts';

export const STUDENT_STATUS: Record<StudentStatus, [string, 'mint' | 'coral' | 'saffron' | 'royal']> = {
  REGULAR: ['منتظم', 'mint'], AT_RISK: ['في خطر', 'coral'], LATE_PAYMENT: ['متأخر في الدفع', 'saffron'], FOLLOW_UP: ['متابعة', 'royal'],
};
