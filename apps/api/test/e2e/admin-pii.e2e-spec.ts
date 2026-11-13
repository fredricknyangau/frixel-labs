import { randomBytes } from 'node:crypto';
import { RequestMethod } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
const CAP = '/api/v1/learn/capstone/demo-path-capstone';
const run = randomBytes(3).toString('hex');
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
  await t.app.get(CapstoneService, { strict: false }).seedPilotDefinition('demo-path');
  admin = await createStaff(t, `pii-admin-${run}@example.com`, 'admin');
  instructor = await createStaff(t, `pii-inst-${run}@example.com`, 'instructor');
});

const revealCount = () => t.prisma.auditEvent.count({ where: { action: { in: ['academy.learner.email_revealed', 'academy.request.email_revealed'] } } });
const as = (s: Staff, path: string) => get(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const asPost = (s: Staff, path: string) => post(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const tokenOf = (link: string) => /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)![1]!;

async function submitRequest(name: string, email: string): Promise<string> {
  await post(t.app, '/api/v1/academy/access-requests')
    .send({ name, email, courseSlug: 'demo-course', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consent: true })
    .expect(202);
  return (await t.prisma.accessRequest.findFirstOrThrow({ where: { email }, orderBy: { createdAt: 'desc' } })).id;
}

/** Every parameterless GET route under /admin, found from controller metadata, so new routes are covered automatically. */
function adminGetPaths(): string[] {
  const paths: string[] = [];
  for (const wrapper of [...t.app.get(ModulesContainer).values()].flatMap((m) => [...m.controllers.values()])) {
    if (!wrapper.metatype || !wrapper.instance) continue;
    const base = String(Reflect.getMetadata('path', wrapper.metatype));
    if (!base.startsWith('admin')) continue;
    const proto = Object.getPrototypeOf(wrapper.instance) as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = proto[name];
      if (typeof handler !== 'function' || Reflect.getMetadata('method', handler) !== RequestMethod.GET) continue;
      const sub = String(Reflect.getMetadata('path', handler));
      const path = [base, sub].filter((p) => p && p !== '/').join('/');
      if (!path.includes(':')) paths.push(`/${path}`);
    }
  }
  return paths;
}

describe('masking walk: no admin GET returns a full email', () => {
  it('walks every admin GET route as an admin with seeded learners, applicants, invitees and staff', async () => {
    const learner = await learnerWithAccess(t, `walk-learner-${run}@example.com`, true, { displayName: 'Walk Learner' });
    await postAs(t, learner.cookie, `${CAP}/project`).send({ title: 'My database app', summary: 'A small app with a relational model.' }).expect(200);
    await postAs(t, learner.cookie, `${CAP}/milestones/1/submissions`).send({ links: ['https://github.com/example/repo'], notes: 'Shared.' }).expect(201);
    const pending = await submitRequest('Pending Person', `walk-pending-${run}@example.com`);
    const approved = await submitRequest('Approved Person', `walk-approved-${run}@example.com`);
    await asPost(admin, `/access-requests/${approved}/decision`).send({ decision: 'approve', reason: 'Fits the cohort' }).expect(200);
    await asPost(admin, '/invites').send({ email: `walk-invitee-${run}@example.com`, reason: 'Direct invite' }).expect(201);
    await post(t.app, '/api/v1/site/leads').send({ name: 'Walk Lead', email: `walk-lead-${run}@example.com`, building: 'A small logistics platform.', stage: 'exploring', need: 'Help choosing an architecture.', consent: true }).expect(202);
    const leadId = (await t.prisma.lead.findFirstOrThrow()).id;
    const submissionId = (await as(admin, '/submissions').expect(200)).body.items[0].id as string;

    const seeded = [`walk-learner-${run}@example.com`, `walk-pending-${run}@example.com`, `walk-approved-${run}@example.com`, `walk-invitee-${run}@example.com`, `walk-lead-${run}@example.com`, `pii-inst-${run}@example.com`];
    const own = `pii-admin-${run}@example.com`;
    const discovered = adminGetPaths();
    expect(discovered.length).toBeGreaterThanOrEqual(15);
    const extra = [`/site/leads/${leadId}`, '/site/leads?status=all', '/messages?status=all', `/learners/${learner.userId}`, `/submissions/${submissionId}`, '/access-requests?status=all', '/access-requests?status=decided', '/audit?limit=200', '/learners?limit=100', '/search?q=walk', '/search?q=pen', '/academy/insights/lessons?course=demo-course', '/academy/insights/questions?course=demo-course'];
    const ownRowAllowed = new Set(['/me', '/staff']); // the caller's own address may appear here and nowhere else

    // routes that need a query (400 without one) are covered by the extras above
    const needsQuery = new Set(['/search', '/academy/insights/lessons', '/academy/insights/questions']);
    for (const path of [...new Set([...discovered.map((p) => p.replace(/^\/admin/, '')).filter((p) => !needsQuery.has(p)), ...extra])]) {
      const res = await as(admin, path).expect(200);
      assertNoLearnerPrivateData(res.body, path); // ADR-0017: no learner-private keys on ANY admin read, old or new
      const body = JSON.stringify(res.body).toLowerCase();
      for (const email of seeded) expect(body, `${path} leaks ${email}`).not.toContain(email);
      if (!ownRowAllowed.has(path.split('?')[0]!)) expect(body, `${path} leaks the admin's own email`).not.toContain(own);
    }
    expect(pending).toBeTruthy();
  });
});

describe('reveal endpoints', () => {
  it('401 unauthenticated, 403 learner and instructor (no academy.pii:reveal)', async () => {
    const { userId } = await createLearner(t, `rv-l-${run}@example.com`);
    const learnerCookie = await loginCookie(t, `rv-l-${run}@example.com`);
    const reqId = await submitRequest('Reveal Person', `rv-req-${run}@example.com`);
    const before = await revealCount();
    for (const path of [`/learners/${userId}/reveal`, `/access-requests/${reqId}/reveal`]) {
      await post(t.app, `${ADMIN}${path}`).send({}).expect(401);
      await post(t.app, `${ADMIN}${path}`).set('Cookie', learnerCookie).send({}).expect(403);
      await asPost(instructor, path).send({}).expect(403);
    }
    expect(await revealCount()).toBe(before); // refused attempts write no reveal rows
  });

  it('admin reveals a learner email: audited with the target id only, returned with the request id, never cached', async () => {
    const { userId } = await createLearner(t, `rv-learner-${run}@example.com`);
    const res = await asPost(admin, `/learners/${userId}/reveal`).send({}).expect(200);
    expect(res.body.email).toBe(`rv-learner-${run}@example.com`);
    expect(res.body.request_id).toBeTruthy();
    expect(res.headers['cache-control']).toMatch(/no-store/);
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'academy.learner.email_revealed', targetId: userId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorUserId: admin.userId, targetType: 'user' });
    expect(JSON.stringify(rows)).not.toContain(`rv-learner-${run}`); // the address is never stored in the audit row
  });

  it('admin reveals an applicant email with an audit row', async () => {
    const reqId = await submitRequest('Reveal Person', `rv-applicant-${run}@example.com`);
    const res = await asPost(admin, `/access-requests/${reqId}/reveal`).send({}).expect(200);
    expect(res.body.email).toBe(`rv-applicant-${run}@example.com`);
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'academy.request.email_revealed', targetId: reqId } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(`rv-applicant-${run}`);
    // and the log shows it, with a label and a masked address only
    const audit = await as(admin, '/audit?action=academy.request.email_revealed').expect(200);
    expect(audit.body.items[0]).toMatchObject({ area: 'academy', target_label: 'Reveal Person' });
    expect(JSON.stringify(audit.body)).not.toContain(`rv-applicant-${run}`);
  });

  it('404 for unknown ids, and for a user id that is not a learner (same answer as the v1 detail route)', async () => {
    const missing = '00000000-0000-4000-8000-000000000000';
    const before = await revealCount();
    await asPost(admin, `/learners/${missing}/reveal`).send({}).expect(404);
    await asPost(admin, `/learners/${instructor.userId}/reveal`).send({}).expect(404);
    await asPost(admin, `/access-requests/${missing}/reveal`).send({}).expect(404);
    await asPost(admin, '/learners/not-a-uuid/reveal').send({}).expect(400);
    expect(await revealCount()).toBe(before);
  });

  it('if the audit write fails the email is NOT returned', async () => {
    const reqId = await submitRequest('Reveal Person', `rv-fail-${run}@example.com`);
    vi.spyOn(t.app.get(AuditService), 'record').mockRejectedValue(new Error('audit down'));
    const res = await asPost(admin, `/access-requests/${reqId}/reveal`).send({});
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain(`rv-fail-${run}`);
  });

  it('is limited to 30 reveals per 10 minutes per staff user; another admin is unaffected', async () => {
    const reqId = await submitRequest('Reveal Person', `rv-throttle-${run}@example.com`);
    for (let i = 0; i < 30; i += 1) await asPost(admin, `/access-requests/${reqId}/reveal`).send({}).expect(200);
    await asPost(admin, `/access-requests/${reqId}/reveal`).send({}).expect(429);
    const other = await createStaff(t, `pii-admin2-${run}@example.com`, 'admin');
    await asPost(other, `/access-requests/${reqId}/reveal`).send({}).expect(200);
  });
});

describe('GET /admin/access-requests: status, search, decision fields', () => {
  it('status=decided, search by name or email prefix (case-insensitive, wildcards escaped), decided_* fields', async () => {
    const amina = await submitRequest('Amina Wanjiru', `amina-${run}@example.com`);
    const brian = await submitRequest('Brian Otieno', `brian-${run}@example.com`);
    await submitRequest('Chao Mwangi', `chao-${run}@example.com`);
    await asPost(admin, `/access-requests/${amina}/decision`).send({ decision: 'approve', reason: 'Strong application' }).expect(200);
    await asPost(admin, `/access-requests/${brian}/decision`).send({ decision: 'reject', reason: 'Outside the cohort' }).expect(200);

    const decided = (await as(admin, '/access-requests?status=decided').expect(200)).body.items as Record<string, unknown>[];
    expect(decided.map((r) => r.id).sort()).toEqual([amina, brian].sort());
    const a = decided.find((r) => r.id === amina)!;
    expect(a).toMatchObject({ status: 'approved', decided_by_display_name: 'Test Learner', reason: 'Strong application' });
    expect(typeof a.decided_at).toBe('string');
    expect(a.email).toBeUndefined();
    expect(a.email_masked).toBe(`a•••••@example.com`);

    const pending = (await as(admin, '/access-requests?status=pending').expect(200)).body.items as Record<string, unknown>[];
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ decided_by_display_name: null, decided_at: null, reason: null });

    expect((await as(admin, '/access-requests?status=all').expect(200)).body.items).toHaveLength(3);
    const byName = (await as(admin, '/access-requests?status=all&search=AMIN').expect(200)).body.items as { id: string }[];
    expect(byName.map((r) => r.id)).toEqual([amina]);
    const byEmail = (await as(admin, `/access-requests?status=all&search=brian-${run.toUpperCase()}`).expect(200)).body.items as { id: string }[];
    expect(byEmail.map((r) => r.id)).toEqual([brian]);
    expect((await as(admin, '/access-requests?status=all&search=mina').expect(200)).body.items).toHaveLength(0); // prefix, not substring
    expect((await as(admin, '/access-requests?status=all&search=%25').expect(200)).body.items).toHaveLength(0); // "%" is literal, not a wildcard
    expect((await as(admin, '/access-requests?status=all&search=_').expect(200)).body.items).toHaveLength(0);
    await as(admin, '/access-requests?status=nonsense').expect(400);
  });
});

describe('GET /admin/audit: area filter and enriched items', () => {
  it('area=academy and area=platform partition the log; items carry area, actor_display_name, target_label', async () => {
    const id = await submitRequest('Audit Person', `audit-${run}@example.com`);
    const linkRes = await asPost(admin, `/access-requests/${id}/decision`).send({ decision: 'approve', reason: 'Fits the cohort' }).expect(200);
    await post(t.app, `/api/v1/auth/invites/${tokenOf(linkRes.body.invite.link)}/accept`).send({ displayName: 'Audit Person', password: STRONG_PASSWORD }).expect(201);

    const academy = (await as(admin, '/audit?area=academy&limit=200').expect(200)).body.items as { action: string; area: string }[];
    const platform = (await as(admin, '/audit?area=platform&limit=200').expect(200)).body.items as { action: string; area: string }[];
    expect(academy.length).toBeGreaterThan(0);
    expect(platform.length).toBeGreaterThan(0);
    expect(academy.every((r) => r.action.startsWith('academy.') && r.area === 'academy')).toBe(true);
    expect(platform.every((r) => !r.action.startsWith('academy.') && r.area === 'platform')).toBe(true);
    const approvedRow = academy.find((r) => r.action === 'academy.request.approved') as unknown as { actor_display_name: string; target_label: string };
    expect(approvedRow).toMatchObject({ actor_display_name: 'Test Learner', target_label: 'Audit Person' });
    const invited = platform.find((r) => r.action === 'identity.invite.created') as unknown as { target_label: string };
    expect(invited.target_label).toBe('a•••••@example.com');
    await as(admin, '/audit?area=other').expect(400);
    expect(JSON.stringify([academy, platform])).not.toContain(`audit-${run}@example.com`);
  });
});
