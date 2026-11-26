import { z } from 'zod';
import { Id, Role } from './common';

export const EgyptPhone = z.string().regex(/^01[0125]\d{8}$/, 'رقم موبايل مصري من 11 رقم');

export const LoginRequest = z.object({ phone: EgyptPhone, password: z.string().min(6) });
export type LoginRequest = z.infer<typeof LoginRequest>;

/** Dev/demo only: log in as the seeded user of a role. Disabled when NODE_ENV=production. */
export const DemoLoginRequest = z.object({ role: z.enum(['teacher', 'student', 'parent']) });
export type DemoLoginRequest = z.infer<typeof DemoLoginRequest>;

export const SessionUser = z.object({
  id: Id,
  name: z.string(),
  phone: z.string(),
  role: Role,
  tenant: z.object({ id: Id, name: z.string(), slug: z.string(), brandColor: z.string() }),
  /** For PARENT: the linked children (student user ids + names). */
  children: z.array(z.object({ id: Id, name: z.string(), grade: z.string() })).default([]),
});
export type SessionUser = z.infer<typeof SessionUser>;

export const AuthResponse = z.object({ accessToken: z.string(), user: SessionUser });
export type AuthResponse = z.infer<typeof AuthResponse>;

export const ChangePasswordRequest = z.object({ oldPassword: z.string().min(1), newPassword: z.string().min(6).max(72) })
  .refine((v) => v.oldPassword !== v.newPassword, { message: 'كلمة السر الجديدة لازم تختلف عن القديمة', path: ['newPassword'] });
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;
