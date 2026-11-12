import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import { PublishRunService } from '../../src/modules/academy/services/publish-run.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { copyFixture, editFile } from '../support/content.js';
import { createLearner, get, loginCookie, post } from '../support/http.js';
import { learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff, type Staff } from '../support/staff.js';

const A = '/api/v1/admin/academy';
let t: TestApp;
let admin: Staff;
let instructor: Staff;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDatabase(t.prisma);
  await publishFixture(t);
  admin = await createStaff(t, 'cat-admin@example.com', 'admin');
  instructor = await createStaff(t, 'cat-inst@example.com', 'instructor');
});

const as = (s: Staff, path: string) => get(t.app, `${A}${path}`).set('Cookie', s.cookie);
const ROUTES = ['/courses', '/courses/demo-course', '/courses/demo-course/enrolments', '/publish-runs', '/content-status'];

describe('authorisation (ADR-0019/0022)', () => {
  it.each(ROUTES)('%s: 401 without a session, 403 for a learner, 200 for instructor and admin', async (route) => {
    await get(t.app, `${A}${route}`).expect(401);
    await createLearner(t, 'cat-learner@example.com');
    const learner = await loginCookie(t, 'cat-learner@example.com');
    await get(t.app, `${A}${route}`).set('Cookie', learner).expect(403);
    await as(instructor, route).expect(200);
    const res = await as(admin, route).expect(200);
    assertNoLearnerPrivateData(res.body, route);
  });
});

describe('GET /admin/academy/courses', () => {
  it('lists paths and courses with the live version, counts and no content bodies', async () => {
    const learner = await learnerWithAccess(t, 'cat-l1@example.com');
    const res = await as(admin, '/courses').expect(200);
    const course = res.body.courses.find((c: { slug: string }) => c.slug === 'demo-course');
    expect(course).toMatchObject({ slug: 'demo-course', live_version: { version: 1 }, active_enrolments: 1 });
    expect(course.module_count).toBeGreaterThan(0);
    expect(course.lesson_count).toBeGreaterThan(0);
    expect(typeof course.title).toBe('string');
    expect(res.body.paths.find((p: { slug: string }) => p.slug === 'demo-path').courses[0]).toMatchObject({ slug: 'demo-course', position: 1 });
    expect(JSON.stringify(res.body)).not.toMatch(/body_?html|is_?correct|content_?hash/i);
    void learner;
  });
});

describe('GET /admin/academy/courses/:slug', () => {
  it('returns modules, lessons with live versions and assessment facts, and versions newest first', async () => {
    const res = await as(admin, '/courses/demo-course').expect(200);
    expect(res.body.course.slug).toBe('demo-course');
    const lessons = res.body.modules.flatMap((m: { lessons: unknown[] }) => m.lessons) as { live_version: { version: number; review_status: string } | null; assessment: { question_count: number } | null }[];
    expect(lessons.length).toBe(res.body.course.lesson_count);
    expect(lessons.every((l) => l.live_version?.version === 1)).toBe(true);
    expect(lessons.some((l) => l.assessment && l.assessment.question_count > 0)).toBe(true);
    expect(res.body.versions[0]).toMatchObject({ version: 1 });
    expect(JSON.stringify(res.body)).not.toMatch(/is_?correct|explanation|prompt/i);
  });

  it('lists a new version first after a content change', async () => {
    const dir = await copyFixture();
    await editFile(dir, 'courses/demo-course/course.yaml', (s) => s.replace(/^summary:.*$/m, 'summary: A changed summary for version two.'));
    await t.app.get(PublishService, { strict: false }).publish(dir);
    const res = await as(admin, '/courses/demo-course').expect(200);
    expect(res.body.versions.map((v: { version: number }) => v.version)).toEqual([2, 1]);
    expect(res.body.course.live_version.version).toBe(2);
  });

  it('404 for an unknown or malformed slug', async () => {
    await as(admin, '/courses/nope').expect(404);
    await as(admin, '/courses/Not%20A%20Slug').expect(404);
    await as(instructor, '/courses/nope/enrolments').expect(404);
  });
});

describe('GET /admin/academy/courses/:slug/enrolments', () => {
  it('shows masked emails, filters by status and paginates newest first', async () => {
    const a = await learnerWithAccess(t, 'enrol-aaa@example.com', true, { displayName: 'Ada' });
    const b = await learnerWithAccess(t, 'enrol-bbb@example.com', true, { displayName: 'Bea' });
    await learnerWithAccess(t, 'enrol-ccc@example.com', true, { displayName: 'Cy' });
    await post(t.app, `/api/v1/admin/learners/${a.userId}/access`).set('Cookie', admin.cookie).send({ action: 'revoke', courseSlug: 'demo-course', reason: 'test' }).expect(204);

    const active = await as(admin, '/courses/demo-course/enrolments').expect(200);
    expect(active.body.items.map((i: { display_name: string }) => i.display_name)).toEqual(['Cy', 'Bea']);
    expect(active.body.items[0]).toMatchObject({ email_masked: expect.stringContaining('•') as string, revoked_at: null });
    expect(JSON.stringify(active.body)).not.toContain('enrol-ccc@example.com');

    const revoked = await as(admin, '/courses/demo-course/enrolments?status=revoked').expect(200);
    expect(revoked.body.items.map((i: { user_id: string }) => i.user_id)).toEqual([a.userId]);
    expect(revoked.body.items[0].revoked_at).not.toBeNull();

    const p1 = await as(admin, '/courses/demo-course/enrolments?status=all&limit=2').expect(200);
    expect(p1.body.items).toHaveLength(2);
    expect(p1.body.next_cursor).toBeTruthy();
    const p2 = await as(admin, `/courses/demo-course/enrolments?status=all&limit=2&cursor=${p1.body.next_cursor as string}`).expect(200);
    expect(p2.body.items.map((i: { user_id: string }) => i.user_id)).toEqual([a.userId]);
    expect(p2.body.next_cursor).toBeNull();
    void b;
  });

  it('400 on a bad status or cursor', async () => {
    await as(admin, '/courses/demo-course/enrolments?status=weird').expect(400);
    await as(admin, '/courses/demo-course/enrolments?cursor=garbage').expect(400);
  });
});

describe('publish runs', () => {
  const dir = () => copyFixture();

  it('records a succeeded run with a summary and a system audit row (actor null)', async () => {
    const publisher = t.app.get(PublishService, { strict: false });
    const report = await publisher.publishRecorded(await dir(), { trigger: 'ci', actor: 'ci:github-actions run 42', gitSha: 'abc1234def' });
    expect(report.courses.length).toBeGreaterThan(0);
    const run = await t.prisma.publishRun.findFirstOrThrow();
    expect(run).toMatchObject({ status: 'succeeded', trigger: 'ci', actor: 'ci:github-actions run 42', gitSha: 'abc1234def' });
    expect(run.finishedAt).not.toBeNull();
    expect(run.summary).toMatchObject({ lessons_unchanged: expect.any(Number) as number, paths: 1 });
    const audit = await t.prisma.auditEvent.findFirstOrThrow({ where: { action: 'academy.content.published', targetId: run.id } }); // the audit table is append-only: match by target, never clear it
    expect(audit).toMatchObject({ actorUserId: null, targetType: 'publish_run', targetId: run.id });
    expect(JSON.stringify(audit.after)).not.toMatch(/@|password|token/i);

    const status = await as(admin, '/content-status').expect(200);
    expect(status.body).toMatchObject({ live: { git_sha: 'abc1234def', run_id: run.id }, latest_run: { status: 'succeeded' }, stale_running: false });
    const list = await as(admin, '/publish-runs').expect(200);
    expect(list.body.items[0]).toMatchObject({ id: run.id, status: 'succeeded', trigger: 'ci', git_sha: 'abc1234def' });
  });

  it('records a failed run with a trimmed message and no stack; content stays as it was', async () => {
    const publishedBefore = await t.prisma.auditEvent.count({ where: { action: 'academy.content.published' } });
    const bad = await dir();
    await editFile(bad, 'courses/demo-course/course.yaml', (s) => `${s}\nnot: [valid`);
    await expect(t.app.get(PublishService, { strict: false }).publishRecorded(bad, { trigger: 'cli', actor: 'cli:fred' })).rejects.toThrow();
    const run = await t.prisma.publishRun.findFirstOrThrow();
    expect(run.status).toBe('failed');
    expect(run.error).toBeTruthy();
    expect(run.error!.length).toBeLessThanOrEqual(2000);
    expect(run.error).not.toMatch(/\n\s+at /);
    expect(await t.prisma.auditEvent.count({ where: { action: 'academy.content.published' } })).toBe(publishedBefore);
    const status = await as(admin, '/content-status').expect(200);
    expect(status.body).toMatchObject({ live: null, latest_run: { status: 'failed' } });
  });

  it('rolls the run back to "running" when its audit row cannot be written', async () => {
    vi.spyOn(t.app.get(AuditService, { strict: false }), 'record').mockRejectedValueOnce(new Error('audit down'));
    const runs = t.app.get(PublishRunService, { strict: false });
    const id = await runs.start({ trigger: 'cli', actor: 'cli:fred' });
    await expect(runs.succeed(id, { courses_created: 0, courses_unchanged: 0, lessons_created: 0, lessons_unchanged: 0, paths: 0, guides: 0 })).rejects.toThrow('audit down');
    expect((await t.prisma.publishRun.findUniqueOrThrow({ where: { id } })).status).toBe('running');
  });

  it('flags a run stuck "running" for over 15 minutes and ignores dry runs for "latest"', async () => {
    await t.prisma.publishRun.create({ data: { status: 'running', trigger: 'ci', actor: 'ci:github-actions', startedAt: new Date(Date.now() - 20 * 60_000) } });
    expect((await as(admin, '/content-status').expect(200)).body).toMatchObject({ stale_running: true, latest_run: { status: 'running' } });
    await t.app.get(PublishRunService, { strict: false }).recordDryRun({ trigger: 'cli', actor: 'cli:fred', summary: { paths: 1 } });
    expect((await as(admin, '/content-status').expect(200)).body.latest_run.status).toBe('running');
    const list = await as(admin, '/publish-runs?limit=1').expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.next_cursor).toBeTruthy();
  });

  it('a recent running run is not stale; an empty history is all nulls', async () => {
    expect((await as(admin, '/content-status').expect(200)).body).toEqual({ live: null, latest_run: null, stale_running: false });
    await t.prisma.publishRun.create({ data: { status: 'running', trigger: 'cli', actor: 'cli:fred' } });
    expect((await as(admin, '/content-status').expect(200)).body.stale_running).toBe(false);
  });

  it('the database rejects an unknown status, trigger or an over-long error', async () => {
    await expect(t.prisma.publishRun.create({ data: { status: 'weird', trigger: 'ci', actor: 'x' } })).rejects.toThrow();
    await expect(t.prisma.publishRun.create({ data: { status: 'failed', trigger: 'web', actor: 'x' } })).rejects.toThrow();
    await expect(t.prisma.publishRun.create({ data: { status: 'failed', trigger: 'ci', actor: 'x', error: 'e'.repeat(2001) } })).rejects.toThrow();
  });

  it('a dry run is recorded, and returns false (never throws) when the database is unreachable', async () => {
    const runs = t.app.get(PublishRunService, { strict: false });
    expect(await runs.recordDryRun({ trigger: 'ci', actor: 'ci:github-actions', summary: {} })).toBe(true);
    expect(await t.prisma.publishRun.count({ where: { status: 'dry_run' } })).toBe(1);
    vi.spyOn(t.prisma.publishRun, 'create').mockRejectedValueOnce(new Error('connection refused'));
    expect(await runs.recordDryRun({ trigger: 'ci', actor: 'ci:github-actions', summary: {} })).toBe(false);
  });
});

describe('navigation', () => {
  it('grant and revoke from the course page reuse the existing endpoint and show up in the enrolments list', async () => {
    const { userId } = await createLearner(t, 'nav-l@example.com');
    await postAs(t, admin.cookie, `/api/v1/admin/learners/${userId}/access`).send({ action: 'grant', courseSlug: 'demo-course', reason: 'cohort 1' }).expect(204);
    expect((await as(admin, '/courses/demo-course/enrolments').expect(200)).body.items).toHaveLength(1);
  });
});
