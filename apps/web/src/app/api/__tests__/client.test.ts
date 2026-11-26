import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AuthResponse, CourseSummary } from '@hessa/contracts';
import { api, HttpError, resolveRoute, tokenStore } from '../client';

describe('api client', () => {
  it('resolves contract routes and encodes params', () => {
    expect(resolveRoute('getCourse', { id: 'a b' })).toEqual({ method: 'GET', path: '/courses/a%20b' });
    expect(() => resolveRoute('getCourse')).toThrow(/Missing route param id/);
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    await api('demoLogin', { body: { role: 'teacher' }, schema: AuthResponse }); // sets the refresh session
    tokenStore.set('expired');
    const courses = await api('listCourses', { schema: z.array(CourseSummary) });
    expect(courses.length).toBeGreaterThan(0);
    expect(tokenStore.get()).toMatch(/^mock\.teacher\./);
  });

  it('surfaces the contract ApiError body when the role guard refuses', async () => {
    const r = await api('demoLogin', { body: { role: 'student' }, schema: AuthResponse });
    tokenStore.set(r.accessToken);
    const e = await api('billingSummary').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(HttpError);
    expect(e).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
  });
});
