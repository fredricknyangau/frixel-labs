import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { maskEmail } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, login, loginCookie, post } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { codeFor, createStaff, signInWithRecovery, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
const CAP = '/api/v1/learn/capstone/demo-path-capstone';
let t: TestApp;
let admin: Staff;
const run = randomBytes(3).toString('hex');
const email = (p: string) => `${p}-${run}@example.com`;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
  await publishFixture(t);
  await t.app.get(CapstoneService, { strict: false }).seedPilotDefinition('demo-path');
  admin = await createStaff(t, email('admin'), 'admin');
});

const as = (s: { cookie: string }, method: 'get' | 'post', path: string) => (method === 'get' ? get(t.app, path) : post(t.app, path)).set('Cookie', s.cookie);
/** Pretend the staff member's last step-up was 11 minutes ago. */
const ageStepUp = (userId: string) =>
  t.prisma.$executeRaw`UPDATE identity.session_mfa SET step_up_at = now() - interval '11 minutes' WHERE session_id IN (SELECT id FROM identity.sessions WHERE user_id = ${userId}::uuid)`;
const auditOf = (action: string, targetId: string) => t.prisma.auditEvent.findFirst({ where: { action, targetId }, orderBy: { id: 'desc' } });

describe('authorization matrix', () => {
  it('401 unauthenticated, 403 learner, 403 instructor where the permission is missing', async () => {
    const instructor = await createStaff(t, email('inst'), 'instructor');
    await createLearner(t, email('plain'));
    const learner = { cookie: await loginCookie(t, email('plain')) };
    const id = '018f0000-0000-7000-8000-00000000dead';
    const routes: [('get' | 'post'), string, boolean][] = [
      // method, path, may an instructor use it?
      ['get', `${ADMIN}/learners`, true], ['get', `${ADMIN}/learners/${id}`, true], ['post', `${ADMIN}/learners/${id}/access`, false],
      ['get', `${ADMIN}/submissions`, true], ['get', `${ADMIN}/submissions/${id}`, true], ['post', `${ADMIN}/submissions/${id}/review`, true],
      ['get', `${ADMIN}/projects`, true], ['post', `${ADMIN}/projects/${id}/defense`, true],
      ['get', `${ADMIN}/staff`, false], ['post', `${ADMIN}/staff/${id}/roles`, false], ['post', `${ADMIN}/users/${id}/status`, false],
      ['post', `${ADMIN}/staff/${id}/mfa/reset`, false], ['post', `${ADMIN}/staff/${id}/enrolment-code`, false], ['get', `${ADMIN}/sessions`, true], ['post', `${ADMIN}/sessions/${id}/revoke`, true],
    ];
    for (const [method, path, instructorMay] of routes) {
      const anon = method === 'get' ? get(t.app, path) : post(t.app, path).send({});
      expect((await anon).status, `${method} ${path} anon`).toBe(401);
      const asLearner = as(learner, method, path);
      expect((await (method === 'post' ? asLearner.send({}) : asLearner)).status, `${method} ${path} learner`).toBe(403);
      const asInstr = as(instructor, method, path);
      const status = (await (method === 'post' ? asInstr.send({}) : asInstr)).status;
      if (instructorMay) expect([403, 401], `${method} ${path} instructor must pass authorization`).not.toContain(status);
      else expect(status, `${method} ${path} instructor`).toBe(403);
    }
  });
});

describe('learners', () => {
  it('lists learners only (never staff) with enrolment and progress counts; search, status filter and keyset paging work', async () => {
    const ids: string[] = [];
    for (const n of ['amina', 'brian', 'chao', 'dede', 'eli']) ids.push((await createLearner(t, email(n), { displayName: `Learner ${n}` })).userId);
    await t.prisma.$executeRaw`UPDATE identity.users SET status = 'disabled' WHERE id = ${ids[4]!}::uuid`;

    const all = await as(admin, 'get', `${ADMIN}/learners?limit=100`).expect(200);
    expect(all.body.items.map((l: { id: string }) => l.id).sort()).toEqual([...ids].sort()); // learners only: staff are not listed
    expect(all.body.items.every((l: Record<string, unknown>) => l.email === undefined && typeof l.email_masked === 'string')).toBe(true);

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res: { body: { items: { id: string }[]; next_cursor: string | null } } = await as(admin, 'get', `${ADMIN}/learners?limit=2${cursor ? `&cursor=${cursor}` : ''}`).expect(200);
      seen.push(...res.body.items.map((l) => l.id));
      cursor = res.body.next_cursor;
      pages++;
    } while (cursor);
    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(5);

    expect((await as(admin, 'get', `${ADMIN}/learners?search=BRIAN`).expect(200)).body.items).toHaveLength(1); // case-insensitive
    expect((await as(admin, 'get', `${ADMIN}/learners?search=%25`).expect(200)).body.items).toHaveLength(0); // LIKE wildcard is escaped
    expect((await as(admin, 'get', `${ADMIN}/learners?status=disabled`).expect(200)).body.items).toHaveLength(1);
    await as(admin, 'get', `${ADMIN}/learners?status=bogus`).expect(400);
    await as(admin, 'get', `${ADMIN}/learners?cursor=garbage`).expect(400);
  });

  it('grant and revoke: reason required, audited with before/after, takes effect, and is refused when it is a no-op', async () => {
    const { userId } = await createLearner(t, email('gr'));
    const grant = (body: Record<string, unknown>) => as(admin, 'post', `${ADMIN}/learners/${userId}/access`).send(body);
    await grant({ action: 'grant', courseSlug: 'demo-course' }).expect(400); // no reason
    await grant({ action: 'grant', courseSlug: 'demo-course', reason: 'x', role: 'admin' }).expect(400); // mass assignment
    await grant({ action: 'grant', courseSlug: 'no-such-course', reason: 'x' }).expect(404);
    await grant({ action: 'revoke', courseSlug: 'demo-course', reason: 'nothing to revoke' }).expect(409);

    await grant({ action: 'grant', courseSlug: 'demo-course', reason: 'Enrolled by phone' }).expect(204);
    await grant({ action: 'grant', courseSlug: 'demo-course', reason: 'again' }).expect(409);
    const enrolment = await t.prisma.enrolment.findFirstOrThrow({ where: { userId } });
    expect(enrolment.grantedBy).toBe(`admin:${admin.userId}`);
    expect(enrolment.source).toBe('admin_grant'); // records HOW access was given
    const granted = await auditOf('academy.access.granted', userId);
    expect(granted?.reason).toBe('Enrolled by phone');
    expect(granted?.actorUserId).toBe(admin.userId);
    expect(granted?.after).toMatchObject({ course_slug: 'demo-course', access: 'active' });

    const cookie = await loginCookie(t, email('gr'));
    expect((await get(t.app, '/api/v1/learn/dashboard').set('Cookie', cookie).expect(200)).body.courses).toHaveLength(1);

    await grant({ action: 'revoke', courseSlug: 'demo-course', reason: 'Paused by request' }).expect(204);
    expect((await get(t.app, '/api/v1/learn/dashboard').set('Cookie', cookie).expect(200)).body.courses).toEqual([]);
    expect((await auditOf('academy.access.revoked', userId))?.reason).toBe('Paused by request');
    await grant({ action: 'grant', courseSlug: 'demo-course', reason: 'Back again' }).expect(204); // re-grant reactivates
  });

  it('access change and its audit row are one unit: an invalid audit write rolls the grant back', async () => {
    const { userId } = await createLearner(t, email('atomic'));
    // reason is trimmed to 500 by the DTO limit, so force the DB CHECK to fail via the audit service instead:
    const { AuditService } = await import('../../src/modules/platform/index.js');
    const { vi } = await import('vitest');
    const audit = t.app.get(AuditService);
    const original = audit.record.bind(audit);
    const spy = vi.spyOn(audit, 'record').mockImplementation(async (tx, input) => {
      if (input.action === 'academy.access.granted') throw new Error('boom after the change');
      return original(tx, input);
    });
    const res = await as(admin, 'post', `${ADMIN}/learners/${userId}/access`).send({ action: 'grant', courseSlug: 'demo-course', reason: 'x' });
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await t.prisma.enrolment.count({ where: { userId } })).toBe(0);
  });

  it('detail returns identity, enrolment, progress and capstone status; staff and unknown ids are 404', async () => {
    const { userId, cookie } = await learnerWithAccess(t, email('detail'));
    await postAs(t, cookie, `${CAP}/project`).send({ title: 'My database app', summary: 'A small app with a relational model.' }).expect(200);
    const res = await as(admin, 'get', `${ADMIN}/learners/${userId}`).expect(200);
    expect(res.body.learner).toMatchObject({ id: userId, email_masked: maskEmail(email('detail')), status: 'active' });
    expect(res.body.learner.email).toBeUndefined();
    expect(res.body.enrolments[0]).toMatchObject({ courseSlug: 'demo-course', completedLessons: 0 });
    expect(res.body.enrolments[0].totalLessons).toBeGreaterThan(0);
    expect(res.body.capstone[0].stages).toHaveLength(8);
    await as(admin, 'get', `${ADMIN}/learners/${admin.userId}`).expect(404);
    await as(admin, 'get', `${ADMIN}/learners/018f0000-0000-7000-8000-00000000dead`).expect(404);
    await as(admin, 'get', `${ADMIN}/learners/not-a-uuid`).expect(400);
  });
});

describe('submissions, reviews and defences', () => {
  async function submitted() {
    const { userId, cookie } = await learnerWithAccess(t, email('sub'), true, { displayName: 'Sub Mitter' });
    await postAs(t, cookie, `${CAP}/project`).send({ title: 'My database app', summary: 'A small app with a relational model.' }).expect(200);
    await postAs(t, cookie, `${CAP}/milestones/1/submissions`).send({ links: ['https://github.com/example/repo'], notes: 'Problem statement and discovery notes.' }).expect(201);
    const pending = await as(admin, 'get', `${ADMIN}/submissions?status=pending`).expect(200);
    return { userId, cookie, submission: pending.body.items[0] as { id: string; projectId: string }, rubric: pending.body.rubric as string[] };
  }

  it('lists pending submissions with the learner name, links and the learner message under "message"', async () => {
    const { userId, submission, rubric } = await submitted();
    expect(submission).toMatchObject({ stage: 1, stageKey: 'discovery', version: 1, message: 'Problem statement and discovery notes.' });
    expect((submission as unknown as { learner: { id: string; displayName: string } }).learner).toMatchObject({ id: userId, displayName: 'Sub Mitter' });
    expect(rubric.length).toBeGreaterThan(0);
    expect(Object.keys(submission)).not.toContain('notes');
    expect((await as(admin, 'get', `${ADMIN}/home`).expect(200)).body.badges.submissions_awaiting).toBe(1);
    await as(admin, 'get', `${ADMIN}/submissions/${submission.id}`).expect(200);
    await as(admin, 'get', `${ADMIN}/submissions?status=bogus`).expect(400);
  });

  it('review: validated, audited in the same transaction, one review per submission; instructors may review', async () => {
    const { submission, rubric } = await submitted();
    const review = (s: Staff, body: Record<string, unknown>) => as(s, 'post', `${ADMIN}/submissions/${submission.id}/review`).send(body);
    await review(admin, { decision: 'accepted', scores: {}, feedback: 'ok' }).expect(400); // domain rule: at least one score
    await review(admin, { decision: 'accepted', scores: { [rubric[0]!]: 1 }, feedback: 'ok' }).expect(400); // accepted needs passing scores
    await review(admin, { decision: 'accepted', scores: { [rubric[0]!]: 3 } }).expect(400); // feedback required
    await review(admin, { decision: 'maybe', scores: { [rubric[0]!]: 3 }, feedback: 'x' }).expect(400);

    const instructor = await createStaff(t, email('inst'), 'instructor');
    await review(instructor, { decision: 'revision_requested', scores: { [rubric[0]!]: 2 }, feedback: 'Name the target user.' }).expect(200);
    const row = await auditOf('academy.submission.reviewed', submission.id);
    expect(row).toMatchObject({ actorRole: 'instructor', reason: 'Name the target user.' });
    expect(row?.after).toMatchObject({ decision: 'revision_requested', milestone_status: 'revision_requested' });
    expect((await review(admin, { decision: 'accepted', scores: { [rubric[0]!]: 3 }, feedback: 'again' })).status).toBe(409);
    expect((await as(admin, 'get', `${ADMIN}/submissions?status=reviewed`).expect(200)).body.items[0].review.feedback).toBe('Name the target user.');
    expect((await as(admin, 'get', `${ADMIN}/submissions?status=pending`).expect(200)).body.items).toHaveLength(0);
  });

  it('a failure after the review rolls back the review, the milestone change and the audit row', async () => {
    const { submission, rubric } = await submitted();
    const { AuditService } = await import('../../src/modules/platform/index.js');
    const { vi } = await import('vitest');
    const audit = t.app.get(AuditService);
    const spy = vi.spyOn(audit, 'record').mockRejectedValueOnce(new Error('boom after the review'));
    const res = await as(admin, 'post', `${ADMIN}/submissions/${submission.id}/review`).send({ decision: 'accepted', scores: { [rubric[0]!]: 3 }, feedback: 'Good' });
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await t.prisma.review.count({ where: { submissionId: submission.id } })).toBe(0);
    expect((await t.prisma.milestone.findFirstOrThrow({ where: { stage: 1 } })).status).toBe('submitted');
    await as(admin, 'post', `${ADMIN}/submissions/${submission.id}/review`).send({ decision: 'accepted', scores: { [rubric[0]!]: 3 }, feedback: 'Good' }).expect(200); // still reviewable
  });

  it('record a defence: validated, audited, listed with the project', async () => {
    const { submission } = await submitted();
    const defend = (body: Record<string, unknown>) => as(admin, 'post', `${ADMIN}/projects/${submission.projectId}/defense`).send(body);
    const ok = { format: 'live', questions: ['Why this schema?'], changeTaskResult: 'Added the missing index.', outcome: 'passed' };
    await defend({ ...ok, format: 'recorded' }).expect(400); // recorded needs a recording URL (domain rule)
    await defend({ ...ok, format: 'recorded', recordingUrl: 'http://insecure.example.com/x' }).expect(400); // https only
    await defend({ ...ok, outcome: 'meh' }).expect(400);
    await defend({ ...ok, changeTaskResult: '   ' }).expect(400);
    await as(admin, 'post', `${ADMIN}/projects/018f0000-0000-7000-8000-00000000dead/defense`).send(ok).expect(404);
    await defend(ok).expect(201);
    const audit = await auditOf('academy.defense.recorded', submission.projectId);
    expect(audit?.reason).toBe('Added the missing index.');
    const projects = await as(admin, 'get', `${ADMIN}/projects`).expect(200);
    expect(projects.body.items[0].defenses).toHaveLength(1);
    expect(projects.body.items[0].learner.displayName).toBe('Sub Mitter');
  });
});

describe('team and access', () => {
  it('lists staff with roles and MFA status, never learners', async () => {
    await createLearner(t, email('learner'));
    const res = await as(admin, 'get', `${ADMIN}/staff`).expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ email: admin.email, email_masked: maskEmail(admin.email) }); // the caller's own row keeps the full address
    expect(res.body.items[0]).toMatchObject({ roles: ['admin'], mfaEnrolled: true, status: 'active' });
    expect(res.body.items[0].activeSessions).toBeGreaterThanOrEqual(1);
  });

  it('role change needs a fresh step-up: stale -> 401 step_up_required, then a real step-up unlocks it', async () => {
    const { userId } = await createLearner(t, email('promote'));
    const change = () => as(admin, 'post', `${ADMIN}/staff/${userId}/roles`).send({ role: 'instructor', action: 'add', reason: 'New mentor' });
    await ageStepUp(admin.userId);
    const stale = await change();
    expect(stale.status).toBe(401);
    expect(stale.body.error.code).toBe('step_up_required');
    expect(await t.prisma.userRole.count({ where: { userId, role: 'instructor' } })).toBe(0);

    await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', admin.cookie).send({ code: codeFor(admin.secret, 1) }).expect(204);
    const done = await change().expect(200);
    expect(done.body.roles.sort()).toEqual(['instructor', 'learner']);
    const audit = await auditOf('identity.role.granted', userId);
    expect(audit).toMatchObject({ reason: 'New mentor', actorUserId: admin.userId });
    expect(audit?.before).toEqual({ roles: ['learner'] });
    expect(audit?.after).toEqual({ roles: ['instructor', 'learner'] });

    // The new instructor must now enrol an authenticator before the console works.
    expect((await login(t, email('promote'))).body.mfa).toBe('enrol_required');
    await change().expect(409); // already has it
  });

  it('lock-out protections: no self-demotion, no self-disable, no self MFA reset, never the last admin', async () => {
    const body = (extra: Record<string, unknown>) => ({ reason: 'test', ...extra });
    await as(admin, 'post', `${ADMIN}/staff/${admin.userId}/roles`).send(body({ role: 'admin', action: 'remove' })).expect(409);
    await as(admin, 'post', `${ADMIN}/users/${admin.userId}/status`).send(body({ status: 'disabled' })).expect(409);
    await as(admin, 'post', `${ADMIN}/staff/${admin.userId}/mfa/reset`).send(body({})).expect(409);

    const second = await createStaff(t, email('admin2'), 'admin');
    // second removes the first admin => allowed (second remains)
    await as(second, 'post', `${ADMIN}/staff/${admin.userId}/roles`).send(body({ role: 'admin', action: 'remove' })).expect(200);
    // the removed admin's sessions ended with the role
    await as(admin, 'get', `${ADMIN}/me`).expect(401);
    // and now `second` is the last admin: cannot be disabled by anyone else, nor demote themselves
    await as(second, 'post', `${ADMIN}/staff/${second.userId}/roles`).send(body({ role: 'admin', action: 'remove' })).expect(409);
  });

  it('two admins removing each other at once: at most one succeeds and one admin always remains', async () => {
    const second = await createStaff(t, email('racer'), 'admin');
    const body = { role: 'admin', action: 'remove', reason: 'race' };
    const [a, b] = await Promise.all([
      as(admin, 'post', `${ADMIN}/staff/${second.userId}/roles`).send(body),
      as(second, 'post', `${ADMIN}/staff/${admin.userId}/roles`).send(body),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses.filter((s) => s === 200).length).toBe(1);
    expect([401, 409]).toContain(statuses.find((s) => s !== 200));
    expect(await t.prisma.userRole.count({ where: { role: 'admin' } })).toBe(1);
  });

  it('disable ends sessions and blocks sign-in; enable restores; needs reason and step-up', async () => {
    const { userId } = await createLearner(t, email('victim'));
    const cookie = await loginCookie(t, email('victim'));
    await get(t.app, '/api/v1/learn/dashboard').set('Cookie', cookie).expect(200);
    const setStatus = (b: Record<string, unknown>) => as(admin, 'post', `${ADMIN}/users/${userId}/status`).send(b);
    await setStatus({ status: 'disabled' }).expect(400); // reason
    await ageStepUp(admin.userId);
    expect((await setStatus({ status: 'disabled', reason: 'Policy' })).body.error.code).toBe('step_up_required');
    await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', admin.cookie).send({ code: codeFor(admin.secret, 1) }).expect(204);
    await setStatus({ status: 'disabled', reason: 'Left the programme' }).expect(204);
    await get(t.app, '/api/v1/learn/dashboard').set('Cookie', cookie).expect(401);
    expect((await login(t, email('victim'))).status).toBe(401);
    expect((await auditOf('identity.user.disabled', userId))?.reason).toBe('Left the programme');
    await setStatus({ status: 'disabled', reason: 'again' }).expect(409);
    await setStatus({ status: 'active', reason: 'Returned' }).expect(204);
    expect((await login(t, email('victim'))).status).toBe(200);
  });

  it('MFA reset removes the authenticator and ends the target\'s sessions; they re-enrol at next sign-in', async () => {
    const target = await createStaff(t, email('lostphone'), 'instructor');
    await as(admin, 'post', `${ADMIN}/staff/${target.userId}/mfa/reset`).send({}).expect(400);
    await as(admin, 'post', `${ADMIN}/staff/${target.userId}/mfa/reset`).send({ reason: 'Lost phone, identity confirmed in person' }).expect(204);
    expect(await t.prisma.mfaFactor.count({ where: { userId: target.userId } })).toBe(0);
    expect(await t.prisma.mfaRecoveryCode.count({ where: { userId: target.userId } })).toBe(0);
    await as(target, 'get', `${ADMIN}/me`).expect(401);
    expect((await login(t, target.email)).body.mfa).toBe('enrol_required');
    expect((await auditOf('identity.mfa.reset', target.userId))?.reason).toMatch(/Lost phone/);
    await as(admin, 'post', `${ADMIN}/staff/${target.userId}/mfa/reset`).send({ reason: 'again' }).expect(409); // nothing left to reset
  });

  it('own sessions: listed with the current one flagged; others can be revoked; not the current one; never someone else\'s', async () => {
    const other = await signInWithRecovery(t, admin, admin.recoveryCodes[0]!);
    const list = await as(admin, 'get', `${ADMIN}/sessions`).expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    const otherId = list.body.items.find((s: { current: boolean }) => !s.current).id as string;
    const currentId = list.body.items.find((s: { current: boolean }) => s.current).id as string;

    await as(admin, 'post', `${ADMIN}/sessions/${currentId}/revoke`).send({}).expect(409);
    const stranger = await createStaff(t, email('stranger'), 'instructor');
    const strangerSession = (await as(stranger, 'get', `${ADMIN}/sessions`).expect(200)).body.items[0].id as string;
    await as(admin, 'post', `${ADMIN}/sessions/${strangerSession}/revoke`).send({}).expect(404);
    await as(stranger, 'get', `${ADMIN}/me`).expect(200); // untouched

    await as(admin, 'post', `${ADMIN}/sessions/${otherId}/revoke`).send({}).expect(204);
    await get(t.app, `${ADMIN}/me`).set('Cookie', other).expect(401);
    expect((await auditOf('identity.session.revoked', otherId))?.actorUserId).toBe(admin.userId);
    await as(admin, 'get', `${ADMIN}/me`).expect(200);
  });
});

describe('audit reader and ADR-0017', () => {
  it('audit items carry the actor\'s name from Identity (the table stores only ids)', async () => {
    const { userId } = await createLearner(t, email('named'));
    await as(admin, 'post', `${ADMIN}/learners/${userId}/access`).send({ action: 'grant', courseSlug: 'demo-course', reason: 'Names please' }).expect(204);
    const res = await as(admin, 'get', `${ADMIN}/audit?targetType=user&limit=200`).expect(200);
    const row = res.body.items.find((r: { targetId: string; action: string }) => r.targetId === userId && r.action === 'academy.access.granted');
    expect(row.actor).toBeUndefined(); // no actor object (and so no actor email) from v2
    expect(row).toMatchObject({ actor_display_name: 'Test Learner', area: 'academy', target_label: 'Test Learner' });
    expect(JSON.stringify(res.body)).not.toContain(admin.email);
  });

  it('no new admin route returns learner-private data, even with it really seeded (ADR-0017)', async () => {
    const { userId, cookie } = await learnerWithAccess(t, email('private'));
    await postAs(t, cookie, `${CAP}/project`).send({ title: 'My database app', summary: 'A small app with a relational model.' }).expect(200);
    await postAs(t, cookie, `${CAP}/milestones/1/submissions`).send({ links: ['https://github.com/example/repo'], notes: 'Shared with reviewers.' }).expect(201);
    const [lesson] = await t.prisma.lesson.findMany({ take: 1 });
    await t.prisma.$executeRaw`INSERT INTO academy.journal_entries (id, user_id, learned, hard, next, created_at, updated_at) VALUES (gen_random_uuid(), ${userId}::uuid, 'PRIVATE-JOURNAL-TEXT', 'PRIVATE-HARD', 'PRIVATE-NEXT', now(), now())`;
    await t.prisma.$executeRaw`INSERT INTO academy.lesson_notes (id, user_id, lesson_id, text, created_at) VALUES (gen_random_uuid(), ${userId}::uuid, ${lesson!.id}::uuid, 'PRIVATE-LESSON-NOTE', now())`;
    expect(await t.prisma.$queryRaw`SELECT 1 FROM academy.journal_entries WHERE learned = 'PRIVATE-JOURNAL-TEXT'`).toHaveLength(1);
    expect(await t.prisma.$queryRaw`SELECT 1 FROM academy.lesson_notes WHERE text = 'PRIVATE-LESSON-NOTE'`).toHaveLength(1);

    const submissionId = (await as(admin, 'get', `${ADMIN}/submissions`).expect(200)).body.items[0].id as string;
    const paths = [
      '/home', '/academy/funnel', '/registry', '/search?q=sub', '/me', '/audit?limit=200', '/learners?limit=100', `/learners/${userId}`, '/submissions', '/submissions?status=reviewed',
      `/submissions/${submissionId}`, '/projects', '/staff', '/sessions', '/products', '/access-requests?status=all', '/invites', '/courses',
    ];
    for (const path of paths) {
      const res = await as(admin, 'get', `${ADMIN}${path}`).expect(200);
      assertNoLearnerPrivateData(res.body, path);
      expect(JSON.stringify(res.body), path).not.toMatch(/PRIVATE-(JOURNAL-TEXT|HARD|NEXT|LESSON-NOTE)/);
    }
  });
});
