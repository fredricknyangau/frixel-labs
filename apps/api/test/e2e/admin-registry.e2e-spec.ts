import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie } from '../support/http.js';
import { createStaff } from '../support/staff.js';

const URL_ = '/api/v1/admin/registry';
type Area = { id: string; stage: string; nav: { key: string; available: boolean; unavailable_reason: string | null }[] };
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

describe('GET /admin/registry', () => {
  it('401 unauthenticated and 403 learner', async () => {
    await get(t.app, URL_).expect(401);
    await createLearner(t, 'r-learner@example.com');
    const cookie = await loginCookie(t, 'r-learner@example.com');
    await get(t.app, URL_).set('Cookie', cookie).expect(403);
  });

  it('admin: every area, platform first, pre-launch areas flagged, no permission strings leaked', async () => {
    const admin = await createStaff(t, 'r-admin@example.com', 'admin');
    const res = await get(t.app, URL_).set('Cookie', admin.cookie).expect(200);
    const areas = res.body.areas as Area[];
    expect(areas.map((a) => a.id)).toEqual(['platform', 'academy', 'site', 'brand', 'connect', 'kukufiti']);
    expect(areas.find((a) => a.id === 'connect')?.stage).toBe('pre_launch');
    expect(areas.find((a) => a.id === 'academy')?.nav.map((n) => n.key)).toEqual(['overview', 'requests', 'invites', 'learners', 'courses', 'learning', 'submissions', 'capstones', 'feedback', 'portfolios', 'content']);
    expect(areas.find((a) => a.id === 'site')?.nav[0]).toMatchObject({ key: 'leads', available: true, unavailable_reason: null, badge: 'new_leads' });
    expect(JSON.stringify(res.body)).not.toMatch(/permission|:read|:write/);
  });

  it('instructor: no Access requests, Invites, Team, Audit, Products; areas without items are dropped', async () => {
    const instructor = await createStaff(t, 'r-inst@example.com', 'instructor');
    const res = await get(t.app, URL_).set('Cookie', instructor.cookie).expect(200);
    const areas = res.body.areas as Area[];
    expect(areas.map((a) => a.id)).toEqual(['platform', 'academy', 'brand']);
    expect(areas[0]!.nav.map((n) => n.key)).toEqual(['home', 'settings']);
    expect(areas[1]!.nav.map((n) => n.key)).toEqual(['overview', 'learners', 'courses', 'learning', 'submissions', 'capstones', 'content']);
  });

  it('GET /admin/me lists academy.pii:reveal for admin only', async () => {
    const admin = await createStaff(t, 'r-admin2@example.com', 'admin');
    const instructor = await createStaff(t, 'r-inst2@example.com', 'instructor');
    const a = await get(t.app, '/api/v1/admin/me').set('Cookie', admin.cookie).expect(200);
    const i = await get(t.app, '/api/v1/admin/me').set('Cookie', instructor.cookie).expect(200);
    expect(a.body.permissions).toContain('academy.pii:reveal');
    expect(i.body.permissions).not.toContain('academy.pii:reveal');
  });
});
