import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TestApp } from '../support/app.js';
import { createLearner, get, login, loginCookie, STRONG_PASSWORD } from '../support/http.js';

/**
 * The per-IP throttle protects the credential routes only. /auth/me is called by the web
 * app on every page render and must never be rate-limited like login.
 */
describe('auth throttling scope', () => {
  let t: TestApp;
  let resetDatabase: (typeof import('../support/app.js'))['resetDatabase'];
  const previous = process.env.AUTH_THROTTLE_LIMIT;
  beforeAll(async () => {
    // AppModule reads the environment when it is first imported, so set the limit BEFORE importing it.
    process.env.AUTH_THROTTLE_LIMIT = '5';
    const support = await import('../support/app.js');
    resetDatabase = support.resetDatabase;
    t = await support.createTestApp();
  });
  afterAll(async () => { await t.app.close(); process.env.AUTH_THROTTLE_LIMIT = previous; });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  it('rate-limits login per IP but never /auth/me', async () => {
    await createLearner(t, 'ada@example.com'); // consumes 1 of 5 (invite accept)
    const cookie = await loginCookie(t, 'ada@example.com'); // 2 of 5
    for (let i = 0; i < 30; i++) await get(t.app, '/api/v1/auth/me').set('Cookie', cookie).expect(200);
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) statuses.push((await login(t, 'ada@example.com', STRONG_PASSWORD)).status);
    expect(statuses).toContain(429);
    expect((await get(t.app, '/api/v1/auth/me').set('Cookie', cookie)).status).toBe(200);
  });
});
