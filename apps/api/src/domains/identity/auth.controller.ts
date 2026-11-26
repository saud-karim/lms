import { Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { AuthResponse, ChangePasswordRequest, DemoLoginRequest, LoginRequest, SessionUser } from '@hessa/contracts';
import type { Request, Response } from 'express';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Public } from '../../shared/auth/decorators';
import { appConfig } from '../../shared/config';
import { DAY_MS } from '../../shared/time';
import { ZBody } from '../../shared/validation/zod';
import { AuthService, IssuedSession } from './auth.service';
import { UsersService } from './users/users.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly users: UsersService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@ZBody(LoginRequest) body: LoginRequest, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    return this.withCookie(res, await this.auth.login(body));
  }

  @Public()
  @Post('demo')
  @HttpCode(200)
  async demo(@ZBody(DemoLoginRequest) body: DemoLoginRequest, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    return this.withCookie(res, await this.auth.demoLogin(body));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    try {
      return this.withCookie(res, await this.auth.refresh(readCookie(req)));
    } catch (e) {
      res.clearCookie(appConfig.refreshCookie, { path: appConfig.refreshCookiePath });
      throw e;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readCookie(req));
    res.clearCookie(appConfig.refreshCookie, { path: appConfig.refreshCookiePath });
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<SessionUser> {
    return this.auth.me(user);
  }

  @Post('change-password')
  @HttpCode(204)
  changePassword(@CurrentUser() user: AuthUser, @ZBody(ChangePasswordRequest) body: ChangePasswordRequest): Promise<void> {
    return this.users.changePassword(user.userId, body.oldPassword, body.newPassword);
  }

  private withCookie(res: Response, session: IssuedSession): AuthResponse {
    res.cookie(appConfig.refreshCookie, session.refreshToken, {
      httpOnly: true, sameSite: 'lax', secure: appConfig.isProduction, path: appConfig.refreshCookiePath,
      maxAge: appConfig.refreshTtlDays * DAY_MS,
    });
    return session.response;
  }
}

function readCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[appConfig.refreshCookie];
}
