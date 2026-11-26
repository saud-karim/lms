import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { MobileAuthResponse } from '@hessa/contracts';
import { AuditService } from '../src/domains/audit/audit.service';
import { AuthController } from '../src/domains/identity/auth.controller';
import { AuthService } from '../src/domains/identity/auth.service';
import { PasswordResetService } from '../src/domains/identity/password-reset/password-reset.service';
import { JwtAuthGuard } from '../src/shared/auth/guards';
import { appConfig, secret } from '../src/shared/config';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { hashPassword } from '../src/shared/security/password';
import { maskPhone, SmsSender } from '../src/shared/sms/sms-sender';
import { buildServices, seedTwoTenants } from './harness';

class NullSms extends SmsSender { async send(): Promise<void> { /* noop */ } }

const PHONE = '01000000201';
const PASSWORD = 'secret-1';

async function setup() {
  const s = buildServices();
  const t = await seedTwoTenants(s.db);
  const prisma = s.db as unknown as PrismaService;
  const auth = new AuthService(prisma, new JwtService(), s.users, s.tenancy, s.clock);
  const reset = new PasswordResetService(prisma, s.users, s.tenancy, new NullSms(), new AuditService(prisma, s.users), s.clock);
  const controller = new AuthController(auth, reset);
  await s.db.user.update({ where: { id: t.A.studentId }, data: { passwordHash: await hashPassword(PASSWORD) } });
  return { ...s, t, auth, controller };
}

function req(headers: Record<string, string> = {}, body: unknown = {}, cookies: Record<string, string> = {}): Request {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { headers: lower, body, cookies } as unknown as Request;
}
function res() {
  const cookies: Record<string, { value: string; opts: Record<string, unknown> }> = {};
  const cleared: string[] = [];
  const r = {
    cookie: (name: string, value: string, opts: Record<string, unknown>) => { cookies[name] = { value, opts }; },
    clearCookie: (name: string) => { cleared.push(name); },
  };
  return { r: r as unknown as Response, cookies, cleared };
}
const MOBILE = { 'X-Client': 'mobile' };
const WEB = { 'X-Requested-With': 'fetch', Origin: 'http://localhost:5173' };

describe('mobile session transport (X-Client: mobile)', () => {
  it('login returns the refresh token in the body and sets no cookie', async () => {
    const { controller } = await setup();
    const out = res();
    const body = await controller.login({ phone: PHONE, password: PASSWORD }, req(MOBILE), out.r);
    expect(MobileAuthResponse.parse(body).refreshToken.length).toBeGreaterThan(20);
    expect(out.cookies).toEqual({});
  });

  it('web login sets an httpOnly sameSite cookie and keeps the token out of the body', async () => {
    const { controller } = await setup();
    const out = res();
    const body = await controller.login({ phone: PHONE, password: PASSWORD }, req(), out.r);
    expect(body).not.toHaveProperty('refreshToken');
    expect(out.cookies[appConfig.refreshCookie]!.opts).toMatchObject({ httpOnly: true, sameSite: 'lax', path: appConfig.refreshCookiePath });
  });

  it('refresh rotates via body token; reusing the old token is rejected; logout revokes', async () => {
    const { controller } = await setup();
    const first = (await controller.login({ phone: PHONE, password: PASSWORD }, req(MOBILE), res().r)) as MobileAuthResponse;
    const second = (await controller.refresh(req(MOBILE, { refreshToken: first.refreshToken }), res().r)) as MobileAuthResponse;
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(controller.refresh(req(MOBILE, { refreshToken: first.refreshToken }), res().r)).rejects.toMatchObject({ status: 401 });
    // reuse revoked the whole family, so log in again for the logout check
    const third = (await controller.login({ phone: PHONE, password: PASSWORD }, req(MOBILE), res().r)) as MobileAuthResponse;
    await controller.logout(req(MOBILE, { refreshToken: third.refreshToken }), res().r);
    await expect(controller.refresh(req(MOBILE, { refreshToken: third.refreshToken }), res().r)).rejects.toMatchObject({ status: 401 });
  });

  it('mobile refresh without a body token is 401', async () => {
    const { controller } = await setup();
    await expect(controller.refresh(req(MOBILE, {}), res().r)).rejects.toMatchObject({ status: 401 });
  });

  it('change-password keeps the session named in X-Refresh-Token and revokes the others', async () => {
    const { controller, t } = await setup();
    const keep = (await controller.login({ phone: PHONE, password: PASSWORD }, req(MOBILE), res().r)) as MobileAuthResponse;
    const other = (await controller.login({ phone: PHONE, password: PASSWORD }, req(MOBILE), res().r)) as MobileAuthResponse;
    await controller.changePassword({ userId: t.A.studentId, tenantId: t.A.tenantId, role: 'STUDENT' },
      { oldPassword: PASSWORD, newPassword: 'new-pass-1' }, req({ ...MOBILE, 'X-Refresh-Token': keep.refreshToken }));
    await expect(controller.refresh(req(MOBILE, { refreshToken: other.refreshToken }), res().r)).rejects.toMatchObject({ status: 401 });
    await expect(controller.refresh(req(MOBILE, { refreshToken: keep.refreshToken }), res().r)).resolves.toHaveProperty('refreshToken');
  });
});

describe('CSRF on cookie refresh/logout', () => {
  it('rejects a cookie refresh without X-Requested-With or from a foreign Origin', async () => {
    const { controller } = await setup();
    const out = res();
    await controller.login({ phone: PHONE, password: PASSWORD }, req(), out.r);
    const cookie = { [appConfig.refreshCookie]: out.cookies[appConfig.refreshCookie]!.value };
    await expect(controller.refresh(req({}, {}, cookie), res().r)).rejects.toMatchObject({ code: 'CSRF_HEADER', status: 403 });
    await expect(controller.refresh(req({ ...WEB, Origin: 'https://evil.example' }, {}, cookie), res().r)).rejects.toMatchObject({ code: 'CSRF_ORIGIN' });
    await expect(controller.logout(req({ Origin: 'https://evil.example' }, {}, cookie), res().r)).rejects.toMatchObject({ status: 403 });
    await expect(controller.refresh(req(WEB, {}, cookie), res().r)).resolves.toHaveProperty('accessToken');
  });
});

describe('JWT and secrets', () => {
  const ctx = (token: string) => ({
    getHandler: () => () => undefined, getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: `Bearer ${token}` } }) }),
  }) as unknown as ExecutionContext;

  it('accepts only HS256 tokens signed with the access secret', async () => {
    const jwt = new JwtService();
    const guard = new JwtAuthGuard(new Reflector(), jwt);
    const payload = { sub: 'u1', tid: 't1', role: 'STUDENT' };
    const good = await jwt.signAsync(payload, { secret: appConfig.accessSecret, algorithm: 'HS256', expiresIn: 60 });
    await expect(guard.canActivate(ctx(good))).resolves.toBe(true);
    const hs512 = await jwt.signAsync(payload, { secret: appConfig.accessSecret, algorithm: 'HS512', expiresIn: 60 });
    await expect(guard.canActivate(ctx(hs512))).rejects.toMatchObject({ status: 401 });
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.`;
    await expect(guard.canActivate(ctx(none))).rejects.toMatchObject({ status: 401 });
    const expired = await jwt.signAsync({ ...payload, exp: Math.floor(Date.now() / 1000) - 10 }, { secret: appConfig.accessSecret, algorithm: 'HS256' });
    await expect(guard.canActivate(ctx(expired))).rejects.toMatchObject({ status: 401 });
  });

  it('requires strong, non-default secrets in production', () => {
    const env = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.X_SECRET;
      expect(() => secret('X_SECRET', 'dev')).toThrow(/required/);
      process.env.X_SECRET = 'short';
      expect(() => secret('X_SECRET', 'dev')).toThrow(/at least/);
      process.env.X_SECRET = 'x'.repeat(40);
      expect(secret('X_SECRET', 'dev')).toBe('x'.repeat(40));
    } finally {
      process.env = env;
    }
  });

  it('masks phones for production SMS logs', () => {
    expect(maskPhone('01012345678')).toBe('010*****678');
  });
});

describe('access control fixes', () => {
  it('students only see live sessions of courses they are enrolled in (or open sessions)', async () => {
    const { live, db, t, clock } = await setup();
    const other = await db.course.create({ data: { tenantId: t.A.tenantId, title: 'Paid', grade: '3 ث', state: 'PUBLISHED', pricePiastres: 10000, billing: 'ONE_TIME' } });
    const base = { startsAt: clock.now().toISOString(), durationMin: 60, audience: '3 ث', recordAutomatically: false };
    await live.schedule(t.A.tenantId, { ...base, title: 'mine', courseId: t.A.courseId });
    await live.schedule(t.A.tenantId, { ...base, title: 'paid', courseId: other.id as string });
    const seen = await live.list({ tenantId: t.A.tenantId, userId: t.A.studentId, role: 'STUDENT' });
    expect(seen.map((s) => s.title)).toEqual(['mine']);
    const teacher = await live.list({ tenantId: t.A.tenantId, userId: t.A.teacherId, role: 'OWNER' });
    expect(teacher).toHaveLength(2);
  });

  it('a tenant cannot rename an account shared with another academy', async () => {
    const { users, db, t } = await setup();
    await db.membership.create({ data: { tenantId: t.B.tenantId, userId: t.A.studentId, role: 'STUDENT' } });
    await expect(users.rename(t.A.studentId, 'hijacked')).rejects.toMatchObject({ code: 'USER_SHARED' });
  });

  it('lesson player exposes a nullable mediaUrl', async () => {
    const { catalog, db, t } = await setup();
    const lesson = await db.lesson.create({ data: { tenantId: t.A.tenantId, chapterId: t.A.chapterId, title: 'L', type: 'VIDEO', position: 1, state: 'PUBLISHED' } });
    const player = await catalog.lessonPlayer(t.A.tenantId, t.A.studentId, lesson.id as string);
    expect(player.lesson.mediaUrl).toBeNull();
  });
});
