import { Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  AuthResponse, CLIENT_HEADER, ChangePasswordRequest, DemoLoginRequest, ForgotPasswordRequest, LoginRequest, MOBILE_CLIENT,
  MobileAuthResponse, REFRESH_TOKEN_HEADER, RefreshTokenRequest, ResetPasswordRequest, SessionUser,
} from '@hessa/contracts';
import type { Request, Response } from 'express';
import type { AuthUser } from '../../shared/auth/auth-user';
import { AllowPendingPasswordChange, CurrentUser, Public } from '../../shared/auth/decorators';
import { appConfig } from '../../shared/config';
import { DAY_MS } from '../../shared/time';
import { ZBody } from '../../shared/validation/zod';
import { DomainError, Errors } from '../../shared/errors/domain-error';
import { AuthService, IssuedSession } from './auth.service';
import { PasswordResetService } from './password-reset/password-reset.service';

/** Per-IP limits for the unauthenticated auth endpoints (per-phone lockout lives in AuthService). */
const AUTH_LIMIT = { default: { limit: 10, ttl: 60_000 } };
const OTP_LIMIT = { default: { limit: 5, ttl: 15 * 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly passwordReset: PasswordResetService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(AUTH_LIMIT)
  @Post('login')
  @HttpCode(200)
  async login(@ZBody(LoginRequest) body: LoginRequest, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse | MobileAuthResponse> {
    return this.deliver(req, res, await this.auth.login(body));
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(AUTH_LIMIT)
  @Post('demo')
  @HttpCode(200)
  async demo(@ZBody(DemoLoginRequest) body: DemoLoginRequest, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse | MobileAuthResponse> {
    return this.deliver(req, res, await this.auth.demoLogin(body));
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse | MobileAuthResponse> {
    if (isMobile(req)) return this.deliver(req, res, await this.auth.refresh(readBodyToken(req)));
    assertSameOriginCookieRequest(req);
    try {
      return this.deliver(req, res, await this.auth.refresh(readCookie(req)));
    } catch (e) {
      res.clearCookie(appConfig.refreshCookie, { path: appConfig.refreshCookiePath });
      throw e;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    if (isMobile(req)) {
      await this.auth.logout(readBodyToken(req, false));
      return;
    }
    assertSameOriginCookieRequest(req);
    await this.auth.logout(readCookie(req));
    res.clearCookie(appConfig.refreshCookie, { path: appConfig.refreshCookiePath });
  }

  /** Always 204, whether or not the phone has an account. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(OTP_LIMIT)
  @Post('password/forgot')
  @HttpCode(204)
  forgot(@ZBody(ForgotPasswordRequest) body: ForgotPasswordRequest): Promise<void> {
    return this.passwordReset.requestCode(body.phone);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle(AUTH_LIMIT)
  @Post('password/reset')
  @HttpCode(204)
  reset(@ZBody(ResetPasswordRequest) body: ResetPasswordRequest): Promise<void> {
    return this.passwordReset.reset(body.phone, body.code, body.newPassword);
  }

  @Get('me')
  @AllowPendingPasswordChange()
  me(@CurrentUser() user: AuthUser): Promise<SessionUser> {
    return this.auth.me(user);
  }

  @Post('change-password')
  @AllowPendingPasswordChange()
  @HttpCode(204)
  changePassword(@CurrentUser() user: AuthUser, @ZBody(ChangePasswordRequest) body: ChangePasswordRequest, @Req() req: Request): Promise<void> {
    const current = isMobile(req) ? headerValue(req, REFRESH_TOKEN_HEADER) : readCookie(req);
    return this.auth.changePassword(user.userId, current, body.oldPassword, body.newPassword);
  }

  /** Mobile clients get the refresh token in the body; browsers get it as an httpOnly cookie only. */
  private deliver(req: Request, res: Response, session: IssuedSession): AuthResponse | MobileAuthResponse {
    if (isMobile(req)) return { ...session.response, refreshToken: session.refreshToken };
    res.cookie(appConfig.refreshCookie, session.refreshToken, {
      httpOnly: true, sameSite: 'lax', secure: appConfig.isProduction, path: appConfig.refreshCookiePath,
      maxAge: appConfig.refreshTtlDays * DAY_MS,
    });
    return session.response;
  }
}

function headerValue(req: Request, name: string): string | undefined {
  const v = req.headers[name.toLowerCase()];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

export function isMobile(req: Request): boolean {
  return headerValue(req, CLIENT_HEADER)?.toLowerCase() === MOBILE_CLIENT;
}

function readBodyToken(req: Request, required = true): string | undefined {
  const parsed = RefreshTokenRequest.safeParse(req.body);
  if (parsed.success) return parsed.data.refreshToken;
  if (required) throw Errors.unauthorized('NO_REFRESH_TOKEN', 'يلزم تسجيل الدخول');
  return undefined;
}

/**
 * CSRF defence for the cookie-authenticated refresh/logout: the browser must send the custom
 * `X-Requested-With` header (which forces a CORS preflight the allowlist rejects cross-site), and an
 * Origin header, when present, must be an allowed web origin.
 */
export function assertSameOriginCookieRequest(req: Request): void {
  const origin = headerValue(req, 'origin');
  if (origin && !appConfig.webOrigins.includes(origin)) throw new DomainError('CSRF_ORIGIN', 'طلب غير مسموح', 403);
  if (!headerValue(req, 'x-requested-with')) throw new DomainError('CSRF_HEADER', 'طلب غير مسموح', 403);
}

function readCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[appConfig.refreshCookie];
}
