import { deriveStudentStatus } from '../src/domains/reporting/domain/student-status';

const base = { avgScore: 80, attendanceRate: 90, hasOverdueDue: false, missingHomework: 0 };

describe('deriveStudentStatus', () => {
  it('REGULAR when all metrics are healthy', () => {
    expect(deriveStudentStatus(base).status).toBe('REGULAR');
  });

  it('AT_RISK when average < 60 or attendance < 70 (boundaries exclusive)', () => {
    expect(deriveStudentStatus({ ...base, avgScore: 59.9 }).status).toBe('AT_RISK');
    expect(deriveStudentStatus({ ...base, attendanceRate: 69 }).status).toBe('AT_RISK');
    expect(deriveStudentStatus({ ...base, avgScore: 60, attendanceRate: 70 }).status).toBe('REGULAR');
  });

  it('LATE_PAYMENT when a due is overdue', () => {
    expect(deriveStudentStatus({ ...base, hasOverdueDue: true }).status).toBe('LATE_PAYMENT');
  });

  it('AT_RISK takes priority over LATE_PAYMENT, which beats FOLLOW_UP', () => {
    expect(deriveStudentStatus({ ...base, avgScore: 40, hasOverdueDue: true }).status).toBe('AT_RISK');
    expect(deriveStudentStatus({ ...base, hasOverdueDue: true, missingHomework: 5 }).status).toBe('LATE_PAYMENT');
    expect(deriveStudentStatus({ ...base, missingHomework: 2 }).status).toBe('FOLLOW_UP');
  });

  it('unknown metrics (no attempts / no attendance yet) do not mark a student at risk', () => {
    expect(deriveStudentStatus({ ...base, avgScore: null, attendanceRate: null }).status).toBe('REGULAR');
  });

  it('explains the reason', () => {
    expect(deriveStudentStatus({ ...base, avgScore: 45, attendanceRate: 50 }).reason).toBe('متوسط الدرجات 45% · الحضور 50%');
  });
});
