import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TestApp } from '../support/app.js';
import { createLearner, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';

/** The password route is rate-limited per IP like login (ADR-0024), on top of the per-account lockout. */
describe('POST /auth/password throttling', () => {
  let t: TestApp;
  let resetDatabase: (typeof import('../support/app.js'))['resetDatabase'];
  const previous = process.env.AUTH_THROTTLE_LIMIT;
  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = '5'; // AppModule reads the environment when first imported
    const support = await import('../support/app.js');
    resetDatabase = support.resetDatabase;
    t = await support.createTestApp();
  });
  afterAll(async () => { await t.app.close(); process.env.AUTH_THROTTLE_LIMIT = previous; });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  it('answers 429 after the per-minute limit', async () => {
    await createLearner(t, 'thr@example.com');
    const cookie = await loginCookie(t, 'thr@example.com');
    const statuses: number[] = [];
    // a policy-breaking new password uses a CORRECT current one: it counts toward the throttle, not the lockout
    for (let i = 0; i < 7; i++) statuses.push((await post(t.app, '/api/v1/auth/password').set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: 'short' })).status);
    expect(statuses.slice(0, 5)).toEqual([400, 400, 400, 400, 400]);
    expect(statuses).toContain(429);
  });
});
