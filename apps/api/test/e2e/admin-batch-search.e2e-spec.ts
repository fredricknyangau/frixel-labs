import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { publishFixture } from '../support/learn.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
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
  admin = await createStaff(t, `bs-admin-${run}@example.com`, 'admin');
  instructor = await createStaff(t, `bs-inst-${run}@example.com`, 'instructor');
});

const asPost = (s: Staff, path: string) => post(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const as = (s: Staff, path: string) => get(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const BATCH = '/access-requests/decisions';

let seq = 0;
/** Seeds an applicant row directly: the public form is rate limited, and this suite needs many requests. */
async function submitRequest(name: string, email: string): Promise<string> {
  seq += 1;
  const row = await t.prisma.accessRequest.create({
    data: { name, email, courseSlug: 'demo-course', courseKey: 'demo-course', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consentAt: new Date(), windowBucket: seq, ipHash: `test-${run}-${seq}` },
  });
  return row.id;
}
type Result = { id: string; outcome: string; invite: null | { id: string; email_masked: string; expires_at: string; link: string }; request_id: string; error: null | { code: string; message: string } };
const results = (body: unknown) => (body as { results: Result[] }).results;
const decisionsFor = (ids: string[]) => t.prisma.accessRequestDecision.findMany({ where: { requestId: { in: ids } } });
const invitesFor = (emails: string[]) => t.prisma.$queryRaw<{ email: string }[]>`SELECT email::text AS email FROM identity.invites WHERE email = ANY(${emails}::citext[])`;

describe('POST /admin/access-requests/decisions', () => {
  it('401 unauthenticated, 403 learner and instructor (no academy.requests:decide)', async () => {
    const id = await submitRequest('Batch Person', `b-auth-${run}@example.com`);
    const body = { ids: [id], decision: 'approve' };
    await post(t.app, `${ADMIN}${BATCH}`).send(body).expect(401);
    await createLearner(t, `b-learner-${run}@example.com`);
    const learnerCookie = await loginCookie(t, `b-learner-${run}@example.com`); // resolve before building the request
    await post(t.app, `${ADMIN}${BATCH}`).set('Cookie', learnerCookie).send(body).expect(403);
    await asPost(instructor, BATCH).send(body).expect(403);
    expect(await decisionsFor([id])).toHaveLength(0);
  });

  it('400 on invalid bodies: 0 or 51 ids, duplicates, non-uuid, bad decision, reject without a reason', async () => {
    const id = await submitRequest('Batch Person', `b-val-${run}@example.com`);
    const uuids = Array.from({ length: 51 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    for (const body of [
      { ids: [], decision: 'approve' },
      { ids: uuids, decision: 'approve' },
      { ids: [id, id], decision: 'approve' },
      { ids: ['nope'], decision: 'approve' },
      { ids: [id], decision: 'maybe' },
      { ids: [id], decision: 'reject' },
      { ids: [id], decision: 'reject', reason: '   ' },
      { ids: [id], decision: 'approve', reason: 'x'.repeat(501) },
      { decision: 'approve' },
    ]) await asPost(admin, BATCH).send(body).expect(400);
    expect(await decisionsFor([id])).toHaveLength(0);
    await asPost(admin, BATCH).send({ ids: uuids.slice(0, 50), decision: 'approve' }).expect(200); // 50 is the maximum, and unknown ids are reported, not rejected
  });

  it('partial success: approved / already_decided / not_found in one response, links once, masked emails, per-item audit request ids', async () => {
    const a = await submitRequest('Amina', `b-a-${run}@example.com`);
    const b = await submitRequest('Brian', `b-b-${run}@example.com`);
    const done = await submitRequest('Done', `b-done-${run}@example.com`);
    await asPost(admin, `/access-requests/${done}/decision`).send({ decision: 'reject', reason: 'Earlier decision' }).expect(200);
    const missing = '00000000-0000-4000-8000-000000000000';

    const res = await asPost(admin, BATCH).send({ ids: [a, done, missing, b], decision: 'approve' }).expect(200);
    const out = results(res.body);
    expect(out.map((r) => [r.id, r.outcome])).toEqual([[a, 'approved'], [done, 'already_decided'], [missing, 'not_found'], [b, 'approved']]);
    for (const r of out) expect(r.request_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Set(out.map((r) => r.request_id)).size).toBe(4); // one audit request id per item
    const first = out[0]!;
    expect(first.invite).toMatchObject({ email_masked: 'b•••••@example.com' });
    expect(first.invite!.link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
    expect(out[1]!.invite).toBeNull();
    expect(out.every((r) => r.error === null)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain(`b-a-${run}@example.com`);

    // the audit rows carry each item's own request id, the default reason, and no token or address
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'academy.request.approved', targetId: { in: [a, b] } } });
    expect(rows.map((r) => r.requestId).sort()).toEqual([out[0]!.request_id, out[3]!.request_id].sort());
    expect(rows.every((r) => r.reason === 'Approved in batch')).toBe(true);
    expect(JSON.stringify(rows)).not.toContain(first.invite!.link.split('/invite/')[1]);
    expect(await decisionsFor([a, b, done])).toHaveLength(3);
    expect(await invitesFor([`b-a-${run}@example.com`, `b-b-${run}@example.com`])).toHaveLength(2);
  });

  it('reject needs a reason, records it, and issues no invite', async () => {
    const a = await submitRequest('Amina', `b-r1-${run}@example.com`);
    const b = await submitRequest('Brian', `b-r2-${run}@example.com`);
    const out = results((await asPost(admin, BATCH).send({ ids: [a, b], decision: 'reject', reason: 'Outside the cohort' }).expect(200)).body);
    expect(out.map((r) => r.outcome)).toEqual(['rejected', 'rejected']);
    expect(out.every((r) => r.invite === null)).toBe(true);
    expect((await decisionsFor([a, b])).every((d) => d.decision === 'rejected' && d.reason === 'Outside the cohort')).toBe(true);
    expect(await invitesFor([`b-r1-${run}@example.com`, `b-r2-${run}@example.com`])).toHaveLength(0);
  });

  it('a business failure on one item is reported as `failed` and the rest of the batch still runs', async () => {
    const blocked = await submitRequest('Blocked', `b-blocked-${run}@example.com`);
    const fine = await submitRequest('Fine', `b-fine-${run}@example.com`);
    await asPost(admin, '/invites').send({ email: `b-blocked-${run}@example.com`, reason: 'Already invited directly' }).expect(201); // open invite exists
    const out = results((await asPost(admin, BATCH).send({ ids: [blocked, fine], decision: 'approve' }).expect(200)).body);
    expect(out[0]).toMatchObject({ id: blocked, outcome: 'failed', invite: null });
    expect(out[0]!.error!.code).toBeTruthy();
    expect(out[0]!.error!.message).toMatch(/open invite/i);
    expect(out[1]).toMatchObject({ id: fine, outcome: 'approved', error: null });
    expect(await decisionsFor([blocked])).toHaveLength(0); // the failed item is still pending
    expect(await decisionsFor([fine])).toHaveLength(1);
  });

  it('an audit failure rolls that item back completely (no decision, no invite) and is reported, not thrown', async () => {
    const first = await submitRequest('First', `b-rb1-${run}@example.com`);
    const second = await submitRequest('Second', `b-rb2-${run}@example.com`);
    const real = t.app.get(AuditService).record.bind(t.app.get(AuditService));
    vi.spyOn(t.app.get(AuditService), 'record').mockRejectedValueOnce(new Error('audit down')).mockImplementation(real);
    const out = results((await asPost(admin, BATCH).send({ ids: [first, second], decision: 'approve' }).expect(200)).body);
    expect(out[0]).toMatchObject({ id: first, outcome: 'failed', invite: null, error: { code: 'internal' } });
    expect(JSON.stringify(out[0])).not.toContain('audit down'); // internal detail is not leaked
    expect(out[1]).toMatchObject({ id: second, outcome: 'approved' });
    expect(await decisionsFor([first])).toHaveLength(0);
    expect(await invitesFor([`b-rb1-${run}@example.com`])).toHaveLength(0);
    expect(await invitesFor([`b-rb2-${run}@example.com`])).toHaveLength(1);
  });

  it('two parallel batches over overlapping ids produce exactly one decision and one invite per request', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 6; i += 1) ids.push(await submitRequest(`Racer ${i}`, `b-race${i}-${run}@example.com`));
    const batchA = ids.slice(0, 4); // 0..3
    const batchB = [...ids.slice(2, 6)].reverse(); // 5..2, overlapping on 2 and 3, in the opposite order
    const [ra, rb] = await Promise.all([
      asPost(admin, BATCH).send({ ids: batchA, decision: 'approve' }).expect(200),
      asPost(admin, BATCH).send({ ids: batchB, decision: 'approve' }).expect(200),
    ]);
    const all = [...results(ra.body), ...results(rb.body)];
    for (const id of ids) {
      const outcomes = all.filter((r) => r.id === id).map((r) => r.outcome).sort();
      expect(outcomes, `request ${id}`).toEqual(id === ids[2] || id === ids[3] ? ['already_decided', 'approved'] : ['approved']);
    }
    expect(all.some((r) => r.outcome === 'failed')).toBe(false);
    expect(await decisionsFor(ids)).toHaveLength(6);
    expect(await invitesFor(ids.map((_, i) => `b-race${i}-${run}@example.com`))).toHaveLength(6);
    // each invite link was handed out exactly once
    const links = all.flatMap((r) => (r.invite ? [r.invite.link] : []));
    expect(new Set(links).size).toBe(links.length);
    expect(links).toHaveLength(6);
  });
});

describe('GET /admin/search', () => {
  it('401 unauthenticated, 403 learner; 400 for q shorter than 2 or longer than 64', async () => {
    await get(t.app, `${ADMIN}/search?q=am`).expect(401);
    await createLearner(t, `s-learner-${run}@example.com`);
    const learnerCookie = await loginCookie(t, `s-learner-${run}@example.com`); // resolve before building the request
    await get(t.app, `${ADMIN}/search?q=am`).set('Cookie', learnerCookie).expect(403);
    await as(admin, '/search?q=a').expect(400);
    await as(admin, '/search?q=%20a%20').expect(400); // trimmed first
    await as(admin, '/search').expect(400);
    await as(admin, `/search?q=${'x'.repeat(65)}`).expect(400);
    await as(admin, `/search?q=${'x'.repeat(64)}`).expect(200);
  });

  it('finds learners and applicants by name or email prefix, case-insensitively; labels and masked sublabels; hrefs', async () => {
    const { userId } = await createLearner(t, `walcott-${run}@example.com`, { displayName: 'Walter Otieno' });
    const reqId = await submitRequest('Wanjiru Kamau', `wanjiru-${run}@example.com`);
    const res = await as(admin, '/search?q=%20WA').expect(200);
    const groups = res.body.groups as { kind: string; items: { id: string; label: string; sublabel: string; href: string }[] }[];
    expect(groups.map((g) => g.kind)).toEqual(['access_request', 'learner']);
    expect(groups[0]!.items).toEqual([{ id: reqId, label: 'Wanjiru Kamau', sublabel: 'w•••••@example.com', href: `/academy/requests?review=${reqId}` }]);
    expect(groups[1]!.items).toEqual([{ id: userId, label: 'Walter Otieno', sublabel: 'w•••••@example.com', href: `/academy/learners/${userId}` }]);
    expect(JSON.stringify(res.body)).not.toContain(`walcott-${run}`);
    expect(JSON.stringify(res.body)).not.toContain(`wanjiru-${run}`);
    assertNoLearnerPrivateData(res.body, '/search');
    // by email prefix, and a non-prefix substring finds nothing
    expect((await as(admin, `/search?q=walcott-${run}`).expect(200)).body.groups).toHaveLength(1);
    expect((await as(admin, '/search?q=anjiru').expect(200)).body.groups).toEqual([]);
    // staff are not learners and do not appear
    expect((await as(admin, '/search?q=bs-inst').expect(200)).body.groups).toEqual([]);
  });

  it('is permission-filtered per group: an instructor sees learners but never applicants', async () => {
    await createLearner(t, `ivy-${run}@example.com`, { displayName: 'Ivy Learner' });
    await submitRequest('Ivy Applicant', `ivy-applicant-${run}@example.com`);
    const groups = (await as(instructor, '/search?q=ivy').expect(200)).body.groups as { kind: string }[];
    expect(groups.map((g) => g.kind)).toEqual(['learner']);
  });

  it('returns at most 5 items per group, escapes LIKE wildcards, and writes no audit rows', async () => {
    for (let i = 0; i < 7; i += 1) await submitRequest(`Zed ${i}`, `zed${i}-${run}@example.com`);
    const before = await t.prisma.auditEvent.count();
    const res = await as(admin, '/search?q=zed').expect(200);
    expect(res.body.groups[0].items).toHaveLength(5);
    expect((await as(admin, '/search?q=%25%25').expect(200)).body.groups).toEqual([]);
    expect((await as(admin, '/search?q=z_').expect(200)).body.groups).toEqual([]);
    expect(await t.prisma.auditEvent.count()).toBe(before);
  });

  it('is limited to 60 searches per minute per staff user', async () => {
    for (let i = 0; i < 60; i += 1) await as(admin, '/search?q=zz').expect(200);
    await as(admin, '/search?q=zz').expect(429);
    await as(instructor, '/search?q=zz').expect(200); // another user has their own bucket
  });
});
