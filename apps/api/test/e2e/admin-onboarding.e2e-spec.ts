import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService, maskEmail } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { publishFixture } from '../support/learn.js';
import { createStaff, type Staff } from '../support/staff.js';

const A = '/api/v1/academy';
const ADMIN = '/api/v1/admin';
let t: TestApp;
let admin: Staff;
const run = randomBytes(3).toString('hex'); // audit rows persist (append-only): scope assertions by unique ids

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
  await publishFixture(t);
  admin = await createStaff(t, `admin-${run}@example.com`, 'admin');
});

const form = (over: Record<string, unknown> = {}) => ({
  name: 'Amina Test', email: `amina-${run}@example.com`, courseSlug: 'demo-course', experienceLevel: 'new_to_tech',
  hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consent: true, ...over,
});
const asStaff = (s: Staff, method: 'get' | 'post', path: string) =>
  (method === 'get' ? get(t.app, path) : post(t.app, path)).set('Cookie', s.cookie);
const tokenOf = (link: string) => /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)![1]!;

async function submitRequest(over: Record<string, unknown> = {}): Promise<string> {
  const body = form(over);
  await post(t.app, `${A}/access-requests`).send(body).expect(202);
  const row = await t.prisma.accessRequest.findFirstOrThrow({ where: { email: body.email as string }, orderBy: { createdAt: 'desc' } });
  return row.id;
}
const approve = (s: Staff, id: string, extra: Record<string, unknown> = {}) =>
  asStaff(s, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'approve', reason: 'Fits the pilot cohort', ...extra });

describe('authorization on onboarding routes', () => {
  it('unauthenticated -> 401, learner -> 403, instructor without permission -> 403', async () => {
    const id = await submitRequest();
    const instructor = await createStaff(t, `inst-${run}@example.com`, 'instructor');
    await createLearner(t, `learner-${run}@example.com`);
    const learner = await loginCookie(t, `learner-${run}@example.com`);

    const routes: [('get' | 'post'), string][] = [
      ['get', `${ADMIN}/access-requests`], ['post', `${ADMIN}/access-requests/${id}/decision`],
      ['get', `${ADMIN}/invites`], ['post', `${ADMIN}/invites`],
      ['post', `${ADMIN}/invites/${id}/revoke`], ['post', `${ADMIN}/invites/${id}/reissue`],
    ];
    for (const [method, path] of routes) {
      const bare = method === 'get' ? get(t.app, path) : post(t.app, path).send({});
      expect((await bare).status, `${method} ${path} unauthenticated`).toBe(401);
      const asLearner = (method === 'get' ? get(t.app, path) : post(t.app, path).send({})).set('Cookie', learner);
      expect((await asLearner).status, `${method} ${path} learner`).toBe(403);
      const asInstructor = asStaff(instructor, method, path);
      expect((await (method === 'post' ? asInstructor.send({ decision: 'approve', reason: 'x' }) : asInstructor)).status, `${method} ${path} instructor`).toBe(403);
    }
  });
});

describe('access request decisions', () => {
  it('lists pending requests without the IP hash, then approving creates one decision + one invite and shows the link once', async () => {
    const id = await submitRequest();
    const list = await asStaff(admin, 'get', `${ADMIN}/access-requests`).expect(200);
    expect(list.body.items.map((r: { id: string }) => r.id)).toContain(id);
    expect(JSON.stringify(list.body)).not.toMatch(/ip_?hash/i);

    const res = await approve(admin, id).expect(200);
    expect(res.body.decision).toBe('approved');
    const link = res.body.invite.link as string;
    expect(link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);

    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: id } })).toBe(1);
    const invites = await t.prisma.$queryRaw<{ id: string; token_hash: string; email: string; role: string; hours: number }[]>`
      SELECT id::text, token_hash, email::text, role, round(extract(epoch FROM (expires_at - created_at)) / 3600)::int AS hours
      FROM identity.invites WHERE email = ${`amina-${run}@example.com`}`;
    expect(invites).toHaveLength(1);
    expect(invites[0]!.hours).toBe(72); // ADR-0014
    expect(invites[0]!.role).toBe('learner');
    expect(invites[0]!.token_hash).not.toContain(tokenOf(link)); // only the hash is stored

    // status moved; the request now shows as approved and carries no token anywhere.
    const approved = await asStaff(admin, 'get', `${ADMIN}/access-requests?status=approved`).expect(200);
    expect(approved.body.items.find((r: { id: string }) => r.id === id).status).toBe('approved');
    expect(JSON.stringify(approved.body)).not.toContain(tokenOf(link));
    const pending = await asStaff(admin, 'get', `${ADMIN}/access-requests?status=pending`).expect(200);
    expect(pending.body.items.map((r: { id: string }) => r.id)).not.toContain(id);

    // Audit: decision row + invite row, with the reason, in the same transaction; no token, no hash.
    const rows = await t.prisma.auditEvent.findMany({ where: { actorUserId: admin.userId, requestId: { not: null } }, orderBy: { id: 'asc' } });
    const decision = rows.find((r) => r.action === 'academy.request.approved' && r.targetId === id);
    expect(decision?.reason).toBe('Fits the pilot cohort');
    expect(rows.some((r) => r.action === 'identity.invite.created' && JSON.stringify(r.after).includes(`amina-${run}@example.com`))).toBe(true);
    expect(JSON.stringify(rows)).not.toContain(tokenOf(link));
    expect(JSON.stringify(rows)).not.toContain(invites[0]!.token_hash);
  });

  it('a second approver gets 409 already_decided (sequential)', async () => {
    const id = await submitRequest();
    await approve(admin, id).expect(200);
    const second = await createStaff(t, `second-${run}@example.com`);
    const again = await approve(second, id);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('already_decided');
    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: id } })).toBe(1);
  });

  it('concurrent approvals: exactly one decision and exactly one invite', async () => {
    const id = await submitRequest();
    const second = await createStaff(t, `racer-${run}@example.com`);
    const [a, b] = await Promise.all([approve(admin, id), approve(second, id)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe('already_decided');
    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: id } })).toBe(1);
    expect(await t.prisma.$queryRaw`SELECT 1 FROM identity.invites WHERE email = ${`amina-${run}@example.com`}`).toHaveLength(1);
    expect(await t.prisma.inviteCourseGrant.count({ where: { requestId: id } })).toBe(1);
  });

  it('reject records a decision, creates no invite, and cannot be approved afterwards', async () => {
    const id = await submitRequest();
    const res = await asStaff(admin, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'reject', reason: 'Outside pilot scope' }).expect(200);
    expect(res.body).toEqual({ decision: 'rejected', invite: null });
    expect(await t.prisma.$queryRaw`SELECT 1 FROM identity.invites WHERE email = ${`amina-${run}@example.com`}`).toHaveLength(0);
    const late = await approve(admin, id);
    expect(late.status).toBe(409);
  });

  it('requires a reason; validates input; unknown request is 404; unknown course is 404 and leaves nothing behind', async () => {
    const id = await submitRequest();
    await asStaff(admin, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'approve' }).expect(400);
    await asStaff(admin, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'approve', reason: '   ' }).expect(400);
    await asStaff(admin, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'maybe', reason: 'x' }).expect(400);
    await asStaff(admin, 'post', `${ADMIN}/access-requests/${id}/decision`).send({ decision: 'approve', reason: 'x', role: 'admin' }).expect(400); // mass assignment
    await asStaff(admin, 'post', `${ADMIN}/access-requests/not-a-uuid/decision`).send({ decision: 'approve', reason: 'x' }).expect(400);
    await approve(admin, '018f0000-0000-7000-8000-00000000dead').expect(404);
    await approve(admin, id, { courseSlug: 'no-such-course' }).expect(404);
    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: id } })).toBe(0);
    expect(await t.prisma.$queryRaw`SELECT 1 FROM identity.invites WHERE email = ${`amina-${run}@example.com`}`).toHaveLength(0);
  });

  it('a failure after the change rolls back the decision, the invite and the course link together', async () => {
    const id = await submitRequest();
    const audit = t.app.get(AuditService);
    const original = audit.record.bind(audit);
    const spy = vi.spyOn(audit, 'record').mockImplementation(async (tx, input) => {
      if (input.action === 'academy.request.approved') throw new Error('boom after the change');
      return original(tx, input);
    });
    const res = await approve(admin, id);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: id } })).toBe(0);
    expect(await t.prisma.$queryRaw`SELECT 1 FROM identity.invites WHERE email = ${`amina-${run}@example.com`}`).toHaveLength(0);
    expect(await t.prisma.inviteCourseGrant.count({ where: { requestId: id } })).toBe(0);
    const leaked = await t.prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM platform.audit_events WHERE action = 'identity.invite.created' AND after->>'request_id' = ${id}`;
    expect(Number(leaked[0]!.n)).toBe(0); // the invite's audit row rolled back too
    // still pending, so it can be decided properly afterwards
    await approve(admin, id).expect(200);
  });

  it('accepting the invite creates the account AND grants the requested course in the same transaction, with an audit row', async () => {
    const id = await submitRequest();
    const link = (await approve(admin, id).expect(200)).body.invite.link as string;
    const accepted = await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Amina', password: STRONG_PASSWORD }).expect(201);
    const userId = accepted.body.user.id as string;

    const enrolments = await t.prisma.enrolment.findMany({ where: { userId } });
    expect(enrolments).toHaveLength(1);
    expect(enrolments[0]!.revokedAt).toBeNull();
    expect(enrolments[0]!.grantedBy).toMatch(/^invite:/);
    expect((await t.prisma.inviteCourseGrant.findFirstOrThrow({ where: { requestId: id } })).appliedAt).not.toBeNull();
    const granted = await t.prisma.auditEvent.findFirst({ where: { action: 'academy.access.granted', targetId: userId } });
    expect(granted).not.toBeNull();
    expect(granted!.actorUserId).toBeNull(); // system action

    const cookie = await loginCookie(t, `amina-${run}@example.com`);
    const dash = await get(t.app, '/api/v1/learn/dashboard').set('Cookie', cookie).expect(200);
    expect(dash.body.courses).toHaveLength(1);
  });

  it('an invite without a course creates the account with no access', async () => {
    const id = await submitRequest({ courseSlug: undefined });
    const link = (await approve(admin, id).expect(200)).body.invite.link as string;
    const accepted = await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Nocourse', password: STRONG_PASSWORD }).expect(201);
    expect(await t.prisma.enrolment.count({ where: { userId: accepted.body.user.id } })).toBe(0);
  });

  it('a failing course grant rolls the whole acceptance back (the invite stays usable)', async () => {
    const id = await submitRequest();
    const link = (await approve(admin, id).expect(200)).body.invite.link as string;
    const audit = t.app.get(AuditService);
    const original = audit.record.bind(audit);
    const spy = vi.spyOn(audit, 'record').mockImplementation(async (tx, input) => {
      if (input.action === 'academy.access.granted') throw new Error('grant failed');
      return original(tx, input);
    });
    const failed = await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Amina', password: STRONG_PASSWORD });
    spy.mockRestore();
    expect(failed.status).toBe(500);
    expect(await t.prisma.$queryRaw`SELECT 1 FROM identity.users WHERE email = ${`amina-${run}@example.com`}`).toHaveLength(0);
    await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'Amina', password: STRONG_PASSWORD }).expect(201); // retry works
  });

  it('decisions are append-only in the database', async () => {
    const id = await submitRequest();
    await approve(admin, id).expect(200);
    await expect(t.prisma.$executeRaw`UPDATE academy.access_request_decisions SET reason = 'rewritten'`).rejects.toThrow(/append-only/);
    await expect(t.prisma.$executeRaw`DELETE FROM academy.access_request_decisions`).rejects.toThrow(/append-only/);
  });
});

describe('invites', () => {
  const createInvite = (s: Staff, body: Record<string, unknown>) =>
    asStaff(s, 'post', `${ADMIN}/invites`).send({ reason: 'Walk-in applicant', ...body });

  it('create: learner role, 72 h, link shown once, never stored/listed/audited; duplicate open invite refused', async () => {
    const email = `walkin-${run}@example.com`;
    const res = await createInvite(admin, { email, courseSlug: 'demo-course' }).expect(201);
    const token = tokenOf(res.body.invite.link);
    expect(await t.prisma.inviteCourseGrant.count({ where: { inviteId: res.body.invite.id } })).toBe(1);

    const list = await asStaff(admin, 'get', `${ADMIN}/invites`).expect(200);
    const row = list.body.items.find((i: { id: string }) => i.id === res.body.invite.id);
    expect(row).toMatchObject({ email_masked: maskEmail(email), role: 'learner', status: 'open', courseSlug: 'demo-course' });
    expect(row.email).toBeUndefined();
    expect(JSON.stringify(list.body)).not.toMatch(/token/i);
    const audits = await t.prisma.auditEvent.findMany({ where: { targetId: res.body.invite.id } });
    expect(audits.map((a) => a.action)).toContain('identity.invite.created');
    expect(JSON.stringify(audits)).not.toContain(token);

    const dup = await createInvite(admin, { email });
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toMatch(/open invite already exists/i);
  });

  it('create: validates email/reason/course; refuses an email that already has an account; cannot choose a role', async () => {
    await createInvite(admin, { email: 'not-an-email' }).expect(400);
    await asStaff(admin, 'post', `${ADMIN}/invites`).send({ email: `x-${run}@example.com` }).expect(400); // no reason
    await createInvite(admin, { email: `x-${run}@example.com`, role: 'admin' }).expect(400); // staff roles are not granted by invite here
    await createInvite(admin, { email: `x-${run}@example.com`, courseSlug: 'nope' }).expect(404);
    await createLearner(t, `existing-${run}@example.com`);
    await createInvite(admin, { email: `existing-${run}@example.com` }).expect(409);
  });

  it('revoke: works once, needs a reason, then the link no longer works; second revoke is 409', async () => {
    const created = await createInvite(admin, { email: `rev-${run}@example.com` }).expect(201);
    const { id, link } = created.body.invite as { id: string; link: string };
    await asStaff(admin, 'post', `${ADMIN}/invites/${id}/revoke`).send({}).expect(400);
    await asStaff(admin, 'post', `${ADMIN}/invites/${id}/revoke`).send({ reason: 'Wrong person' }).expect(204);
    expect((await asStaff(admin, 'post', `${ADMIN}/invites/${id}/revoke`).send({ reason: 'again' })).status).toBe(409);
    await post(t.app, `/api/v1/auth/invites/${tokenOf(link)}/accept`).send({ displayName: 'R', password: STRONG_PASSWORD }).expect(404);
    expect((await t.prisma.auditEvent.findFirst({ where: { action: 'identity.invite.revoked', targetId: id } }))?.reason).toBe('Wrong person');
    await asStaff(admin, 'post', `${ADMIN}/invites/018f0000-0000-7000-8000-00000000dead/revoke`).send({ reason: 'x' }).expect(404);
  });

  it('reissue: revokes an open invite, issues a new link for the same person and course; used invites cannot be reissued', async () => {
    const email = `re-${run}@example.com`;
    const first = (await createInvite(admin, { email, courseSlug: 'demo-course' }).expect(201)).body.invite as { id: string; link: string };
    const second = (await asStaff(admin, 'post', `${ADMIN}/invites/${first.id}/reissue`).send({ reason: 'Link lost' }).expect(201)).body.invite as { id: string; link: string };
    expect(second.id).not.toBe(first.id);
    expect(second.link).not.toBe(first.link);
    expect(await t.prisma.inviteCourseGrant.count({ where: { inviteId: second.id } })).toBe(1);
    await post(t.app, `/api/v1/auth/invites/${tokenOf(first.link)}/accept`).send({ displayName: 'R', password: STRONG_PASSWORD }).expect(404);
    const audit = await t.prisma.auditEvent.findFirst({ where: { action: 'identity.invite.reissued', targetId: second.id } });
    expect(audit?.reason).toBe('Link lost');
    expect(JSON.stringify(audit)).not.toContain(tokenOf(second.link));

    // An expired (never used) invite can be reissued too.
    await t.prisma.$executeRaw`UPDATE identity.invites SET created_at = now() - interval '4 days', expires_at = now() - interval '1 day' WHERE id = ${second.id}::uuid`;
    const third = (await asStaff(admin, 'post', `${ADMIN}/invites/${second.id}/reissue`).send({ reason: 'Expired' }).expect(201)).body.invite as { link: string };
    await post(t.app, `/api/v1/auth/invites/${tokenOf(third.link)}/accept`).send({ displayName: 'Re', password: STRONG_PASSWORD }).expect(201);

    // Accepted => nothing to reissue.
    const used = await t.prisma.$queryRaw<{ id: string }[]>`SELECT id::text FROM identity.invites WHERE used_at IS NOT NULL AND email = ${email}`;
    expect((await asStaff(admin, 'post', `${ADMIN}/invites/${used[0]!.id}/reissue`).send({ reason: 'x' })).status).toBe(409);
  });

  it('a CLI-created staff invite cannot be reissued from the console', async () => {
    const { InviteService } = await import('../../src/modules/identity/services/invite.service.js');
    const created = await t.app.get(InviteService, { strict: false }).create({ email: `staff-inv-${run}@example.com`, role: 'admin', createdBy: 'test' });
    expect((await asStaff(admin, 'post', `${ADMIN}/invites/${created.id}/reissue`).send({ reason: 'x' })).status).toBe(409);
  });

  it('status filter works', async () => {
    const a = (await createInvite(admin, { email: `f1-${run}@example.com` }).expect(201)).body.invite.id as string;
    await createInvite(admin, { email: `f2-${run}@example.com` }).expect(201);
    await asStaff(admin, 'post', `${ADMIN}/invites/${a}/revoke`).send({ reason: 'x' }).expect(204);
    const open = await asStaff(admin, 'get', `${ADMIN}/invites?status=open`).expect(200);
    const revoked = await asStaff(admin, 'get', `${ADMIN}/invites?status=revoked`).expect(200);
    expect(open.body.items.map((i: { id: string }) => i.id)).not.toContain(a);
    expect(revoked.body.items.map((i: { id: string }) => i.id)).toContain(a);
    await asStaff(admin, 'get', `${ADMIN}/invites?status=bogus`).expect(400);
  });
});

describe('courses for the invite form', () => {
  it('lists slug and status to staff who may read invites; not to instructors', async () => {
    const res = await asStaff(admin, 'get', `${ADMIN}/courses`).expect(200);
    expect(res.body.items.map((c: { slug: string }) => c.slug)).toContain('demo-course');
    expect(Object.keys(res.body.items[0]).sort()).toEqual(['slug', 'status']);
    const instructor = await createStaff(t, `inst3-${run}@example.com`, 'instructor');
    await asStaff(instructor, 'get', `${ADMIN}/courses`).expect(403);
  });
});

describe('overview queues and ADR-0017', () => {
  it('shows pending requests and soon-to-expire invites to admins; an instructor sees neither queue', async () => {
    const id = await submitRequest();
    await asStaff(admin, 'post', `${ADMIN}/invites`).send({ email: `soon-${run}@example.com`, reason: 'x' }).expect(201);
    await t.prisma.$executeRaw`UPDATE identity.invites SET expires_at = now() + interval '3 hours' WHERE email = ${`soon-${run}@example.com`}`;
    const o = await asStaff(admin, 'get', `${ADMIN}/overview`).expect(200);
    expect(o.body.pending_requests.count).toBe(1);
    expect(o.body.pending_requests.latest[0].id).toBe(id);
    expect(o.body.invites_expiring_24h).toBe(1);
    await approve(admin, id).expect(200);
    expect((await asStaff(admin, 'get', `${ADMIN}/overview`).expect(200)).body.pending_requests.count).toBe(0);

    const instructor = await createStaff(t, `inst2-${run}@example.com`, 'instructor');
    const mine = await asStaff(instructor, 'get', `${ADMIN}/overview`).expect(200);
    // Instructors may read submissions, so they see that queue; requests and invites stay admin-only.
    expect(mine.body).toEqual({ pending_requests: null, invites_expiring_24h: null, submissions_awaiting_review: 0 });
  });

  it('no onboarding route returns learner-private data (ADR-0017)', async () => {
    const { userId } = await createLearner(t, `private-${run}@example.com`);
    // Seed learner-private data that must never surface through any admin route.
    await t.prisma.$executeRaw`INSERT INTO academy.journal_entries (id, user_id, learned, hard, next, created_at, updated_at) VALUES (gen_random_uuid(), ${userId}::uuid, 'PRIVATE-JOURNAL-TEXT', 'PRIVATE-HARD', 'PRIVATE-NEXT', now(), now())`;
    expect(await t.prisma.$queryRaw`SELECT 1 FROM academy.journal_entries WHERE learned = 'PRIVATE-JOURNAL-TEXT'`).toHaveLength(1); // seeded for real
    await submitRequest();
    for (const path of [`${ADMIN}/overview`, `${ADMIN}/access-requests?status=all`, `${ADMIN}/invites`, `${ADMIN}/courses`, `${ADMIN}/audit?limit=200`, `${ADMIN}/me`]) {
      const res = await asStaff(admin, 'get', path).expect(200);
      assertNoLearnerPrivateData(res.body, path);
      expect(JSON.stringify(res.body)).not.toMatch(/PRIVATE-(JOURNAL-TEXT|HARD|NEXT)/);
    }
  });
});
