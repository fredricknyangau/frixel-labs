import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { completeLesson, publishFixture } from '../support/learn.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
let t: TestApp;
let admin: Staff;
const run = randomBytes(3).toString('hex');

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
  await publishFixture(t);
  admin = await createStaff(t, `home-admin-${run}@example.com`, 'admin');
});

const asStaff = (s: Staff, path: string) => get(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const tokenOf = (link: string) => /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)![1]!;

async function submitRequest(email: string): Promise<string> {
  await post(t.app, '/api/v1/academy/access-requests')
    .send({ name: 'Sample Person', email, courseSlug: 'demo-course', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consent: true })
    .expect(202);
  return (await t.prisma.accessRequest.findFirstOrThrow({ where: { email }, orderBy: { createdAt: 'desc' } })).id;
}
const approve = (s: Staff, id: string) =>
  post(t.app, `${ADMIN}/access-requests/${id}/decision`).set('Cookie', s.cookie).send({ decision: 'approve', reason: 'Fits the pilot cohort' });

describe('GET /admin/home and /admin/academy/funnel: authorization', () => {
  it('401 unauthenticated; 403 learner', async () => {
    await createLearner(t, `home-l-${run}@example.com`);
    const learner = await loginCookie(t, `home-l-${run}@example.com`);
    for (const path of ['/home', '/academy/funnel']) {
      await get(t.app, `${ADMIN}${path}`).expect(401);
      await get(t.app, `${ADMIN}${path}`).set('Cookie', learner).expect(403);
    }
  });
});

describe('GET /admin/home', () => {
  it('empty system: nothing needs attention, tiles are zero with 7-day zero-filled series', async () => {
    const res = await asStaff(admin, '/home').expect(200);
    expect(res.body.attention).toEqual([]);
    expect(res.body.badges).toEqual({ pending_requests: 0, submissions_awaiting: 0, new_leads: 0 });
    const tiles = res.body.academy_pilot.tiles as { key: string; value: number; of: number | null; prior: number | null; series: number[]; unit: string }[];
    expect(tiles.map((x) => x.key)).toEqual(['active_learners', 'lessons_completed', 'median_hours_to_decision', 'invites_accepted']);
    for (const tile of tiles) {
      expect(tile.series).toEqual([0, 0, 0, 0, 0, 0, 0]);
      expect(tile.value).toBe(0);
    }
    expect(tiles[3]).toMatchObject({ of: 0, unit: 'count' });
    expect(tiles[2]).toMatchObject({ unit: 'hours', prior: null });
    expect(res.body.academy_pilot.window_days).toBe(7);
    expect(Array.isArray(res.body.recent_activity)).toBe(true);
    expect(res.body.recent_activity.length).toBeLessThanOrEqual(5);
    assertNoLearnerPrivateData(res.body, '/home');
  });

  it('counts real work: pending requests with age, median hours to decision, accepted invite, completed lesson', async () => {
    const pendingOld = await submitRequest(`pend-old-${run}@example.com`);
    await submitRequest(`pend-new-${run}@example.com`);
    await t.prisma.$executeRaw`UPDATE academy.access_requests SET created_at = now() - interval '3 days' WHERE id = ${pendingOld}::uuid`;
    const decided = await submitRequest(`decided-${run}@example.com`);
    await t.prisma.$executeRaw`UPDATE academy.access_requests SET created_at = now() - interval '4 hours' WHERE id = ${decided}::uuid`;
    const link = (await approve(admin, decided).expect(200)).body.invite.link as string;
    const accepted = await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Sample', password: STRONG_PASSWORD }).expect(201);
    expect(accepted.body.user.id).toBeTruthy();
    const cookie = await loginCookie(t, `decided-${run}@example.com`);
    await completeLesson(t, cookie, 'lesson-a');

    const res = await asStaff(admin, '/home').expect(200);
    const pending = res.body.attention.find((a: { key: string }) => a.key === 'pending_requests');
    expect(pending).toMatchObject({ area: 'academy', count: 2, href: '/academy/requests', detail: 'Oldest waiting 3 days' });
    expect(res.body.badges.pending_requests).toBe(2);
    const tile = (key: string) => res.body.academy_pilot.tiles.find((x: { key: string }) => x.key === key);
    expect(tile('active_learners')).toMatchObject({ value: 1, prior: 0 });
    expect(tile('active_learners').series[6]).toBe(1); // today is the last point
    expect(tile('lessons_completed').value).toBeGreaterThanOrEqual(1);
    expect(tile('median_hours_to_decision').value).toBeGreaterThanOrEqual(4);
    expect(tile('median_hours_to_decision').value).toBeLessThan(4.5);
    expect(tile('invites_accepted')).toMatchObject({ value: 1, of: 1, prior: 0 });
    expect(tile('invites_accepted').series).toEqual([0, 0, 0, 0, 0, 0, 1]);
    expect(JSON.stringify(res.body)).not.toContain(`decided-${run}@example.com`); // no email on Home
    expect(JSON.stringify(res.body)).not.toContain(tokenOf(link));
    expect(JSON.stringify(res.body)).not.toContain(`home-admin-${run}@example.com`); // staff emails are masked too
    const recent = res.body.recent_activity as { action: string; area: string; actor_display_name: string; target_label: string | null; actor?: unknown }[];
    const created = recent.find((r) => r.action === 'identity.invite.created')!;
    expect(created).toMatchObject({ area: 'platform', target_label: 'd•••••@example.com' });
    expect(created.actor).toBeUndefined();
    expect(created.actor_display_name.length).toBeGreaterThan(0);
    expect(recent.find((r) => r.action === 'academy.access.granted')).toMatchObject({ area: 'academy', actor_display_name: 'System' });
    assertNoLearnerPrivateData(res.body, '/home');
  });

  it('instructor: learner figures yes, request queue / recent activity no', async () => {
    await submitRequest(`pend-${run}@example.com`);
    const instructor = await createStaff(t, `home-inst-${run}@example.com`, 'instructor');
    const res = await asStaff(instructor, '/home').expect(200);
    expect(res.body.attention.find((a: { key: string }) => a.key === 'pending_requests')).toBeUndefined();
    expect(res.body.badges.pending_requests).toBeNull();
    expect(res.body.academy_pilot).not.toBeNull();
    expect(res.body.recent_activity).toBeNull();
  });
});

describe('GET /admin/academy/funnel', () => {
  it('follows a 30-day cohort of requests through approval, invite, first lesson and recent activity', async () => {
    await submitRequest(`f-pending-${run}@example.com`);
    const approvedNotAccepted = await submitRequest(`f-noaccept-${run}@example.com`);
    await approve(admin, approvedNotAccepted).expect(200);
    const winner = await submitRequest(`f-winner-${run}@example.com`);
    const link = (await approve(admin, winner).expect(200)).body.invite.link as string;
    await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Sample', password: STRONG_PASSWORD }).expect(201);
    await completeLesson(t, await loginCookie(t, `f-winner-${run}@example.com`), 'lesson-a');

    const res = await asStaff(admin, '/academy/funnel').expect(200);
    expect(res.body.steps.map((s: { key: string }) => s.key)).toEqual(['requested', 'approved', 'accepted_invite', 'finished_lesson_1', 'active_7d']);
    expect(res.body.steps.map((s: { count: number }) => s.count)).toEqual([3, 2, 1, 1, 1]);
    expect(res.body.steps.every((s: { label: string }) => s.label.length > 0)).toBe(true);
    expect(new Date(res.body.since).getTime()).toBeLessThan(Date.now());
    assertNoLearnerPrivateData(res.body, '/academy/funnel');
  });

  it('requests older than the window are not in the cohort', async () => {
    const old = await submitRequest(`f-old-${run}@example.com`);
    await t.prisma.$executeRaw`UPDATE academy.access_requests SET created_at = now() - interval '45 days' WHERE id = ${old}::uuid`;
    const res = await asStaff(admin, '/academy/funnel').expect(200);
    expect(res.body.steps[0].count).toBe(0);
  });

  it('instructors (academy.learners:read) can read it', async () => {
    const instructor = await createStaff(t, `f-inst-${run}@example.com`, 'instructor');
    await asStaff(instructor, '/academy/funnel').expect(200);
  });
});
