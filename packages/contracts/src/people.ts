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
  /** false once deactivated (cannot sign in to this academy). */
  active: z.boolean().optional(),
});
export type StudentRow = z.infer<typeof StudentRow>;

export const StudentsQuery = PageQuery.extend({
  search: z.string().optional(), centerId: z.string().optional(), status: StudentStatus.optional(),
});
export type StudentsQuery = z.infer<typeof StudentsQuery>;

export const StudentProfile = StudentRow.extend({
  parentName: z.string().nullable(), parentPhone: z.string().nullable(), joinedAt: IsoDate,
  parentId: Id.nullable().optional(), grade: z.string().optional(), groupId: Id.nullable().optional(),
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

/**
 * StudentRow plus the one-time temporary passwords of accounts created by this request (null when the phone
 * already had an account). Shown once to the teacher to hand over; the user must change it on first login.
 */
export const CreateStudentResponse = StudentRow.extend({
  temporaryPassword: z.string().nullable(),
  parentTemporaryPassword: z.string().nullable(),
});
export type CreateStudentResponse = z.infer<typeof CreateStudentResponse>;

export const ScanAttendanceRequest = z.object({ groupId: Id, studentCode: z.string() });
export const ScanAttendanceResponse = z.object({ studentName: z.string(), present: z.boolean() });
export type ScanAttendanceResponse = z.infer<typeof ScanAttendanceResponse>;

export const UpdateStudentRequest = z.object({
  name: z.string().trim().min(3), grade: z.string().min(1), groupId: Id.nullable(),
}).partial();
export type UpdateStudentRequest = z.infer<typeof UpdateStudentRequest>;

/** Links a parent by phone; the parent account is created (random temporary password) if missing. */
export const LinkParentRequest = z.object({ phone: EgyptPhone, name: z.string().trim().min(3).optional() });
export type LinkParentRequest = z.infer<typeof LinkParentRequest>;

/** temporaryPassword is set only when the parent account was created by this request (shown once). */
export const LinkParentResponse = z.object({ parentId: Id, name: z.string(), phone: z.string(), temporaryPassword: z.string().nullable() });
export type LinkParentResponse = z.infer<typeof LinkParentResponse>;

export const CenterRequest = z.object({ name: z.string().trim().min(2), address: z.string().default('') });
export type CenterRequest = z.infer<typeof CenterRequest>;
export const UpdateCenterRequest = z.object({ name: z.string().trim().min(2), address: z.string() }).partial();
export const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'الوقت بصيغة 16:30');
export const GroupRequest = z.object({
  name: z.string().trim().min(2), centerId: Id.nullable(), grade: z.string().min(1),
  /** 0 = الأحد … 6 = السبت */
  days: z.array(z.number().int().min(0).max(6)).min(1), startTime: HHMM,
});
export type GroupRequest = z.infer<typeof GroupRequest>;
export const UpdateGroupRequest = GroupRequest.partial();

export const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'التاريخ بصيغة 2026-11-27');
export const AttendanceQuery = z.object({ groupId: Id, date: DateOnly });
export const AttendanceRosterRow = z.object({ studentId: Id, name: z.string(), code: z.string(), present: z.boolean().nullable() });
export type AttendanceRosterRow = z.infer<typeof AttendanceRosterRow>;
export const SetAttendanceRequest = z.object({ groupId: Id, studentId: Id, date: DateOnly, present: z.boolean() });
export type SetAttendanceRequest = z.infer<typeof SetAttendanceRequest>;
