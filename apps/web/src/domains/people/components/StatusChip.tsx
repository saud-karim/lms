import type { StudentStatus } from '@hessa/contracts';
import { Chip } from '@/shared/ui';

export const STATUS_LABEL: Record<StudentStatus, string> = { REGULAR: 'منتظم', AT_RISK: 'في خطر', FOLLOW_UP: 'تابعه', LATE_PAYMENT: 'متأخر في الدفع' };

export function StatusChip({ status }: { status: StudentStatus }) {
  const tone = status === 'AT_RISK' ? 'coral' : status === 'FOLLOW_UP' || status === 'LATE_PAYMENT' ? 'saffron' : 'grey';
  return <Chip tone={tone}>{STATUS_LABEL[status]}</Chip>;
}
