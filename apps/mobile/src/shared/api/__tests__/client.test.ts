import { createApiClient, HttpError, resolveRoute, type TokenStorage } from '../client';

const user = {
  id: 'u1', name: 'أحمد', phone: '01012345678', role: 'STUDENT',
  tenant: { id: 't1', name: 'أكاديمية', slug: 'a', brandColor: '#000' }, children: [], mustChangePassword: false,
};

function memoryStorage(initial: string | null = null): TokenStorage & { value: string | null } {
  const s = {
    value: initial,
    getRefresh: async () => s.value,
    setRefresh: async (t: string | null) => { s.value = t; },
  };
  return s;
}

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (c: Call) => Response) {
  const calls: Call[] = [];
  const fn = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const c = { url: String(url), init: init ?? {} };
    calls.push(c);
    return handler(c);
  });
  return { fn: fn as unknown as typeof fetch, calls };
}
const header = (c: Call, k: string) => (c.init.headers as Record<string, string>)[k];
const body = (c: Call) => (c.init.body ? JSON.parse(String(c.init.body)) : undefined);

describe('resolveRoute', () => {
  it('fills and encodes params from the contracts route map', () => {
    expect(resolveRoute('getLesson', { id: 'a b' })).toEqual({ method: 'GET', path: '/lessons/a%20b' });
    expect(() => resolveRoute('getLesson')).toThrow(/Missing route param id/);
  });
});

describe('api client', () => {
  it('signIn stores the refresh token and sends the bearer + X-Client header afterwards', async () => {
    const storage = memoryStorage();
    const f = fakeFetch((c) => (c.url.endsWith('/auth/login') ? json(200, { accessToken: 'A1', refreshToken: 'R1', user }) : json(200, { ok: true })));
    const client = createApiClient({ baseUrl: 'http://x/api/v1/', storage, fetch: f.fn });

    await client.signIn('login', { phone: '01012345678', password: 'secret1' });
    expect(storage.value).toBe('R1');
    await client.api('me');
    const me = f.calls[1]!;
    expect(me.url).toBe('http://x/api/v1/auth/me');
    expect(header(me, 'Authorization')).toBe('Bearer A1');
    expect(header(me, 'X-Client')).toBe('mobile');
  });

  it('on 401 refreshes once with the stored token (body), rotates it, and retries', async () => {
    const storage = memoryStorage('R1');
    let token = 'OLD';
    const f = fakeFetch((c) => {
      if (c.url.endsWith('/auth/refresh')) { token = 'A2'; return json(200, { accessToken: 'A2', refreshToken: 'R2', user }); }
      return header(c, 'Authorization') === `Bearer ${token}` && token === 'A2' ? json(200, { n: 1 }) : json(401, { code: 'UNAUTHORIZED', message: 'x' });
    });
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });

    await expect(client.api('wallet')).resolves.toEqual({ n: 1 });
    const refresh = f.calls.find((c) => c.url.endsWith('/auth/refresh'))!;
    expect(body(refresh)).toEqual({ refreshToken: 'R1' });
    expect(storage.value).toBe('R2');
    expect(client.getAccessToken()).toBe('A2');
  });

  it('concurrent 401s share a single refresh call (rotating tokens)', async () => {
    const storage = memoryStorage('R1');
    let refreshed = false;
    const f = fakeFetch((c) => {
      if (c.url.endsWith('/auth/refresh')) { refreshed = true; return json(200, { accessToken: 'A2', refreshToken: 'R2', user }); }
      return refreshed ? json(200, {}) : json(401, { code: 'UNAUTHORIZED', message: 'x' });
    });
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });
    await Promise.all([client.api('wallet'), client.api('store'), client.api('me')]);
    expect(f.calls.filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('a rejected refresh clears the stored token and notifies onExpired', async () => {
    const storage = memoryStorage('R1');
    const f = fakeFetch(() => json(401, { code: 'UNAUTHORIZED', message: 'انتهت الجلسة' }));
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });
    const expired = jest.fn();
    client.onExpired(expired);

    await expect(client.api('wallet')).rejects.toBeInstanceOf(HttpError);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(storage.value).toBeNull();
  });

  it('a network failure during refresh keeps the stored token for a later retry', async () => {
    const storage = memoryStorage('R1');
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: jest.fn(async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch });
    await expect(client.refresh()).resolves.toBeNull();
    expect(storage.value).toBe('R1');
  });

  it('refresh without a stored token makes no request', async () => {
    const f = fakeFetch(() => json(200, {}));
    const client = createApiClient({ baseUrl: 'http://x', storage: memoryStorage(), fetch: f.fn });
    await expect(client.refresh()).resolves.toBeNull();
    expect(f.calls).toHaveLength(0);
  });

  it('maps API error bodies and network errors to HttpError with Arabic messages', async () => {
    const client = createApiClient({ baseUrl: 'http://x', storage: memoryStorage(), fetch: fakeFetch(() => json(409, { code: 'ALREADY', message: 'اتسلّم قبل كده' })).fn });
    await expect(client.api('submitHomework', { params: { id: 'h1' }, body: { body: 'x' } })).rejects.toMatchObject({ status: 409, body: { code: 'ALREADY' } });

    const offline = createApiClient({ baseUrl: 'http://x', storage: memoryStorage(), fetch: jest.fn(async () => { throw new TypeError('fail'); }) as unknown as typeof fetch });
    await expect(offline.api('me')).rejects.toMatchObject({ status: 0, body: { code: 'NETWORK' } });
  });

  it('signOut posts the refresh token and wipes it locally even if the call fails', async () => {
    const storage = memoryStorage('R9');
    const f = fakeFetch(() => json(500, { code: 'X', message: 'x' }));
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });
    await client.signOut();
    expect(body(f.calls[0]!)).toEqual({ refreshToken: 'R9' });
    expect(storage.value).toBeNull();
  });

  it('changePassword sends the current refresh token so this session survives', async () => {
    const f = fakeFetch(() => json(204));
    const client = createApiClient({ baseUrl: 'http://x', storage: memoryStorage('R3'), fetch: f.fn });
    await client.changePassword({ oldPassword: 'a', newPassword: 'bbbbbb' });
    expect(header(f.calls[0]!, 'X-Refresh-Token')).toBe('R3');
  });

  it('rejects a login response without a refreshToken (MobileAuthResponse requires it) and stores nothing', async () => {
    const storage = memoryStorage();
    const f = fakeFetch(() => json(200, { accessToken: 'A1', user }));
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });
    await expect(client.signIn('demoLogin', { role: 'student' })).rejects.toThrow();
    expect(storage.value).toBeNull();
    expect(client.getAccessToken()).toBeNull();
  });

  it('sends X-Client: mobile on every request', async () => {
    const storage = memoryStorage();
    const f = fakeFetch(() => json(200, { accessToken: 'A1', user, refreshToken: 'R1' }));
    const client = createApiClient({ baseUrl: 'http://x', storage, fetch: f.fn });
    await client.signIn('login', { phone: '01000000000', password: 'x' });
    expect((f.calls[0]!.init.headers as Record<string, string>)['X-Client']).toBe('mobile');
    expect(storage.value).toBe('R1');
  });
});
