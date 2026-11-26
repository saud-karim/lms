import { z } from 'zod';
import { Id, IsoDate, PageQuery, Piastres } from './common';
import { EgyptPhone } from './identity';

/** attendance domain */
export const Center = z.object({ id: Id, name: z.string(), address: z.string(), studentsCount: z.number().int() });
export type Center = z.infer<typeof Center>;
export const Group = z.object({ id: Id, centerId: Id.nullable(), name: z.string(), schedule: z.string(), studentsCount: z.number().int() });
export type Group = z.infer<typeof Group>;

export const StudentStatus = z.enum(['REGULAR', 'AT_RISK', 'LATE_PAYMENT', 'FOLLOW_UP']);
export type StudentStatus = z.infer<typeof StudentStatus>;

export const StudentRow = z.object({
  id: Id, name: z.string(), phone: z.string(), code: z.string(),
  centerName: z.string().nullable(), groupName: z.string().nullable(),
  avgScore: z.number().nullable(), attendanceRate: z.number().nullable(),
  missingHomework: z.number().int(), paymentStatus: z.enum(['PAID', 'LATE']), status: StudentStatus,
});
export type StudentRow = z.infer<typeof StudentRow>;

export const StudentsQuery = PageQuery.extend({
  search: z.string().optional(), centerId: z.string().optional(), status: StudentStatus.optional(),
});
export type StudentsQuery = z.infer<typeof StudentsQuery>;

export const StudentProfile = StudentRow.extend({
  parentName: z.string().nullable(), parentPhone: z.string().nullable(), joinedAt: IsoDate,
  scores: z.array(z.object({ label: z.string(), score: z.number(), max: z.number() })),
  attendance: z.array(z.object({ date: IsoDate, present: z.boolean() })),
  payments: z.array(z.object({ id: Id, amountPiastres: Piastres, method: z.string(), paidAt: IsoDate })),
});
export type StudentProfile = z.infer<typeof StudentProfile>;

export const CreateStudentRequest = z.object({
  name: z.string().min(3), phone: EgyptPhone, grade: z.string(), groupId: Id.optional(),
  parentName: z.string().optional(), parentPhone: EgyptPhone.optional(),
});
export type CreateStudentRequest = z.infer<typeof CreateStudentRequest>;

export const ScanAttendanceRequest = z.object({ groupId: Id, studentCode: z.string() });
