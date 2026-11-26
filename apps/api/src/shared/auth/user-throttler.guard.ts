import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthUser } from './auth-user';

/** ThrottlerGuard keyed by the authenticated user (JwtAuthGuard runs first), falling back to the client IP. */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const user = req.user as AuthUser | undefined;
    return user ? `user:${user.userId}` : `ip:${String(req.ip ?? '')}`;
  }
}
