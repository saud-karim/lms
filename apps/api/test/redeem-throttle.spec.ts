import { Reflector } from '@nestjs/core';
import { ThrottlerException, ThrottlerStorageService } from '@nestjs/throttler';
import type { ExecutionContext } from '@nestjs/common';
import { BillingController } from '../src/domains/billing/billing.controller';
import { UserThrottlerGuard } from '../src/shared/auth/user-throttler.guard';
import { parseTrustProxy } from '../src/shared/config';

function ctxFor(user: { userId: string } | undefined, ip: string): ExecutionContext {
  const req = { user, ip, headers: {} };
  const res = { header: () => undefined, setHeader: () => undefined };
  return {
    getHandler: () => BillingController.prototype.redeem,
    getClass: () => BillingController,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
}

describe('POST /wallet/redeem throttling', () => {
  it('is guarded by the per-user throttler', () => {
    const guards = Reflect.getMetadata('__guards__', BillingController.prototype.redeem) as unknown[];
    expect(guards).toContain(UserThrottlerGuard);
  });

  it('limits each student separately, regardless of IP', async () => {
    const storage = new ThrottlerStorageService();
    const guard = new UserThrottlerGuard({ throttlers: [{ limit: 100, ttl: 60_000 }] }, storage, new Reflector());
    await guard.onModuleInit();
    for (let i = 0; i < 10; i++) await expect(guard.canActivate(ctxFor({ userId: 's1' }, `10.0.0.${i}`))).resolves.toBe(true);
    await expect(guard.canActivate(ctxFor({ userId: 's1' }, '10.0.0.99'))).rejects.toBeInstanceOf(ThrottlerException);
    await expect(guard.canActivate(ctxFor({ userId: 's2' }, '10.0.0.1'))).resolves.toBe(true);
    storage.onApplicationShutdown();
  });
});

describe('TRUST_PROXY parsing', () => {
  it.each([
    [undefined, undefined], ['', undefined], ['true', true], ['false', false], ['1', 1], ['loopback, 10.0.0.0/8', 'loopback, 10.0.0.0/8'],
  ])('%p -> %p', (raw, expected) => expect(parseTrustProxy(raw)).toBe(expected));
});
