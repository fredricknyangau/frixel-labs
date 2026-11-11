import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff } from '../support/staff.js';

const URL_ = '/api/v1/admin/products';
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
});

describe('GET /admin/products', () => {
  it('401 unauthenticated, 403 learner, 403 instructor (no platform.products:read), 200 admin', async () => {
    await get(t.app, URL_).expect(401);
    await createLearner(t, 'p-learner@example.com');
    const learnerCookie = await loginCookie(t, 'p-learner@example.com'); // resolve before building the request
    await get(t.app, URL_).set('Cookie', learnerCookie).expect(403);
    const instructor = await createStaff(t, 'p-inst@example.com', 'instructor');
    await get(t.app, URL_).set('Cookie', instructor.cookie).expect(403);
    const admin = await createStaff(t, 'p-admin@example.com', 'admin');
    await get(t.app, URL_).set('Cookie', admin.cookie).expect(200);
  });

  it('lists exactly the configured products with a health result each, and nothing sensitive', async () => {
    const admin = await createStaff(t, 'p-admin2@example.com', 'admin');
    const res = await get(t.app, URL_).set('Cookie', admin.cookie).expect(200);
    const items = res.body.items as { id: string; stage: string; health: string | null; healthResult: { state: string; reason: string | null } }[];
    expect(items.map((p) => p.id)).toEqual(['academy', 'site', 'brand', 'connect', 'kukufiti', 'admin']);
    // The admin console has no endpoint of its own; the site URL is not configured in tests.
    expect(items.find((p) => p.id === 'admin')?.healthResult).toMatchObject({ state: 'not_configured', reason: 'no health endpoint' });
    expect(items.find((p) => p.id === 'site')?.healthResult.state).toBe('not_configured');
    expect(['up', 'down']).toContain(items.find((p) => p.id === 'academy')?.healthResult.state);
    expect(items.filter((p) => p.stage === 'pre_launch').map((p) => [p.id, p.healthResult.state])).toEqual([
      ['connect', 'not_configured'],
      ['kukufiti', 'not_configured'],
    ]);
    expect(items.find((p) => p.id === 'brand')?.stage).toBe('live');
    expect(JSON.stringify(res.body)).not.toMatch(/"nav"|"area"/); // registry metadata is served by /admin/registry only
    assertNoLearnerPrivateData(res.body, URL_);
    expect(JSON.stringify(res.body)).not.toMatch(/127\.0\.0\.1|localhost|password|token|secret/i); // no internal URLs leak
  });
});
