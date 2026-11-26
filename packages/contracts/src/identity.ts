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
  /** true until the user replaces the initial password (phone number) given at onboarding. */
  mustChangePassword: z.boolean().default(false),
});
export type SessionUser = z.infer<typeof SessionUser>;

export const AuthResponse = z.object({ accessToken: z.string(), user: SessionUser });
export type AuthResponse = z.infer<typeof AuthResponse>;
/** Header a native client sends so the session transport uses the body instead of the httpOnly cookie. */
export const CLIENT_HEADER = 'X-Client';
export const MOBILE_CLIENT = 'mobile';
/** change-password: the mobile client names its current refresh token here so that session survives. */
export const REFRESH_TOKEN_HEADER = 'X-Refresh-Token';
/** login/demo/refresh response when the request carries `X-Client: mobile`: the refresh token is in the body, no cookie. */
export const MobileAuthResponse = AuthResponse.extend({ refreshToken: z.string().min(1) });
export type MobileAuthResponse = z.infer<typeof MobileAuthResponse>;
/** refresh/logout body for mobile clients (web uses the cookie). */
export const RefreshTokenRequest = z.object({ refreshToken: z.string().min(1).max(200) });
export type RefreshTokenRequest = z.infer<typeof RefreshTokenRequest>;

export const ChangePasswordRequest = z.object({ oldPassword: z.string().min(1), newPassword: z.string().min(6).max(72) })
  .refine((v) => v.oldPassword !== v.newPassword, { message: 'كلمة السر الجديدة لازم تختلف عن القديمة', path: ['newPassword'] });
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;

/** Password reset via SMS one-time code. forgot always answers 204 (no account enumeration). */
export const ForgotPasswordRequest = z.object({ phone: EgyptPhone });
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequest>;
export const ResetPasswordRequest = z.object({
  phone: EgyptPhone,
  code: z.string().regex(/^\d{6}$/, 'الكود 6 أرقام'),
  newPassword: z.string().min(6).max(72),
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequest>;
