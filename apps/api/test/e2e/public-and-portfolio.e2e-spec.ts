import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AccessRequestService } from '../../src/modules/academy/services/access-request.service.js';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { get, post } from '../support/http.js';
import { getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';

const A = '/api/v1/academy';
const form = (over: Record<string, unknown> = {}) => ({ name: 'Amina Test', email: 'amina@example.com', courseSlug: 'demo-course', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consent: true, ...over });
const put = (t: TestApp, cookie: string, path: string) => request(t.app.getHttpServer()).put(path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);

describe('access requests', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  it('stores only the listed fields, answers 202 and is idempotent for the same email + course', async () => {
    await post(t.app, `${A}/access-requests`).send(form()).expect(202);
    await post(t.app, `${A}/access-requests`).send(form({ email: 'AMINA@example.com', motivation: 'second try' })).expect(202); // same person, different case
    expect(await t.prisma.accessRequest.count()).toBe(1);
    const row = await t.prisma.accessRequest.findFirstOrThrow();
    expect(Object.keys(row).sort()).toEqual(['consentAt', 'courseKey', 'courseSlug', 'createdAt', 'device', 'email', 'experienceLevel', 'hoursPerWeek', 'id', 'ipHash', 'motivation', 'name', 'windowBucket']);
    expect(row.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.ipHash).not.toContain('127.0.0.1');
    // a different course is a different request
    await post(t.app, `${A}/access-requests`).send(form({ courseSlug: 'other-course' })).expect(202);
    expect(await t.prisma.accessRequest.count()).toBe(2);
    // the response never reveals whether the email was known
    const dup = await post(t.app, `${A}/access-requests`).send(form()).expect(202);
    const fresh = await post(t.app, `${A}/access-requests`).send(form({ email: 'new@example.com' })).expect(202);
    expect(dup.body).toEqual(fresh.body);
  });

  it('requires the CSRF header and consent, and validates every field', async () => {
    await request(t.app.getHttpServer()).post(`${A}/access-requests`).send(form()).expect(403);
    await post(t.app, `${A}/access-requests`).send(form({ consent: false })).expect(400);
    for (const bad of [{ email: 'nope' }, { name: '' }, { device: 'tablet' }, { hoursPerWeek: '99' }, { experienceLevel: 'x' }, { motivation: 'x'.repeat(501) }, { courseSlug: 'Bad Slug' }, { extra: 'field' }]) {
      await post(t.app, `${A}/access-requests`).send(form(bad)).expect(400);
    }
    expect(await t.prisma.accessRequest.count()).toBe(0);
  });

  it('drops honeypot submissions silently (202, nothing stored)', async () => {
    await post(t.app, `${A}/access-requests`).send(form({ website: 'http://spam.example' })).expect(202);
    expect(await t.prisma.accessRequest.count()).toBe(0);
  });

  it('throttles by hashed IP: the sixth request in an hour is 429', async () => {
    for (let i = 0; i < 5; i++) await post(t.app, `${A}/access-requests`).send(form({ email: `p${i}@example.com` })).expect(202);
    const res = await post(t.app, `${A}/access-requests`).send(form({ email: 'p6@example.com' })).expect(429);
    expect(res.body.error.code).toBe('rate_limited');
    expect(await t.prisma.accessRequest.count()).toBe(5);
  });

  it('exports CSV without the IP hash and neutralises spreadsheet formulas', async () => {
    await post(t.app, `${A}/access-requests`).send(form({ name: '=HYPERLINK("http://evil")', motivation: 'line "quoted", with comma' })).expect(202);
    const csv = await t.app.get(AccessRequestService, { strict: false }).exportCsv();
    expect(csv.split('\n')[0]).toBe('created_at,name,email,course,experience_level,hours_per_week,device,motivation,consent_at');
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain('"line ""quoted"", with comma"');
    expect(csv).not.toMatch(/[0-9a-f]{64}/);
  });
});

describe('outcomes', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

  it('is public, carries an as-of time, and suppresses every figure below 10 learners', async () => {
    const empty = (await get(t.app, `${A}/outcomes`).expect(200)).body;
    expect(new Date(empty.asOf).getTime()).toBeGreaterThan(Date.now() - 60_000);
    for (const f of Object.values(empty.figures) as { status: string }[]) expect(f.status).toBe('not_enough_data');
    // nine learners: still hidden
    const learners = [];
    for (let i = 0; i < 9; i++) learners.push(await learnerWithAccess(t, `l${i}@example.com`));
    for (const l of learners) await postAs(t, l.cookie, '/api/v1/learn/courses/demo-course/lessons/lesson-a/progress').send({ action: 'viewed' }).expect(200);
    const nine = (await get(t.app, `${A}/outcomes`).expect(200)).body;
    expect(nine.figures.learnersStarted).toEqual({ status: 'not_enough_data', message: 'Not enough data yet' });
    expect(JSON.stringify(nine)).not.toMatch(/"value":9/);
    // the tenth makes the figure visible, and it states how many learners it rests on
    const tenth = await learnerWithAccess(t, 'l9@example.com');
    await postAs(t, tenth.cookie, '/api/v1/learn/courses/demo-course/lessons/lesson-a/progress').send({ action: 'viewed' }).expect(200);
    const ten = (await get(t.app, `${A}/outcomes`).expect(200)).body;
    expect(ten.figures.learnersStarted).toEqual({ status: 'ok', value: 10, learners: 10 });
    expect(ten.figures.capstonesAccepted.status).toBe('not_enough_data');
    expect(ten.notes.join(' ')).toMatch(/not predictions/);
    expect(JSON.stringify(ten)).not.toMatch(/example\.com|userId/); // aggregates only
  });
});

describe('capstone extensions and portfolio', () => {
  let t: TestApp; let svc: CapstoneService;
  const CAP = '/api/v1/learn/capstone/demo-path-capstone';
  beforeAll(async () => { t = await createTestApp(); svc = t.app.get(CapstoneService, { strict: false }); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); await svc.seedPilotDefinition('demo-path'); });

  const record = { title: 'Use a unique index for callbacks', context: 'Callbacks can repeat.', options: 'App check; unique index', decision: 'Unique index', consequences: 'Duplicates impossible.' };
  const start = (cookie: string) => postAs(t, cookie, `${CAP}/project`).send({ title: 'My ledger', summary: 'A ledger for contributions.' }).expect(200);

  it('decision records are learner-authored, versioned and private; AI disclosure is one editable record', async () => {
    const a = await learnerWithAccess(t, 'a@example.com'); const b = await learnerWithAccess(t, 'b@example.com');
    await postAs(t, a.cookie, `${CAP}/decision-records`).send(record).expect(404); // no project yet
    await start(a.cookie); await start(b.cookie);
    await postAs(t, a.cookie, `${CAP}/decision-records`).send({ ...record, title: 'x' }).expect(400);
    const v1 = (await postAs(t, a.cookie, `${CAP}/decision-records`).send(record).expect(201)).body;
    expect(v1).toMatchObject({ version: 1, versions: 1 });
    const v2 = (await put(t, a.cookie, `${CAP}/decision-records/${v1.id}`).send({ ...record, decision: 'Unique index plus an idempotency key' }).expect(200)).body;
    expect(v2).toMatchObject({ id: v1.id, version: 2 });
    const list = (await getAs(t, a.cookie, `${CAP}/decision-records`).expect(200)).body.items;
    expect(list).toHaveLength(1); expect(list[0].decision).toContain('idempotency'); expect(list[0].versions).toBe(2);
    expect((await getAs(t, a.cookie, `${CAP}/decision-records/${v1.id}/history`).expect(200)).body.items.map((r: { version: number }) => r.version)).toEqual([2, 1]);
    expect(await t.prisma.decisionRecord.count()).toBe(2); // old version kept
    await expect(t.prisma.decisionRecord.update({ where: { id: (await t.prisma.decisionRecord.findFirstOrThrow({ where: { version: 1 } })).id }, data: { title: 'tampered' } })).rejects.toThrow();
    // another learner sees nothing and cannot edit
    expect((await getAs(t, b.cookie, `${CAP}/decision-records`).expect(200)).body.items).toHaveLength(0);
    await put(t, b.cookie, `${CAP}/decision-records/${v1.id}`).send(record).expect(404);
    await getAs(t, b.cookie, `${CAP}/decision-records/${v1.id}/history`).expect(404);

    expect((await getAs(t, a.cookie, `${CAP}/ai-disclosure`).expect(200)).body.disclosure).toBeNull();
    const d = { toolsUsed: 'An AI chat assistant', usedFor: 'Explaining an error', verified: 'Ran a test with duplicate rows' };
    await put(t, a.cookie, `${CAP}/ai-disclosure`).send({ ...d, verified: '' }).expect(400);
    await put(t, a.cookie, `${CAP}/ai-disclosure`).send(d).expect(200);
    await put(t, a.cookie, `${CAP}/ai-disclosure`).send({ ...d, usedFor: 'Explaining errors' }).expect(200);
    expect(await t.prisma.aiUseDisclosure.count()).toBe(1);
    expect((await getAs(t, b.cookie, `${CAP}/ai-disclosure`).expect(200)).body.disclosure).toBeNull();
  });

  it('defence results are recorded by a reviewer (service/CLI) and visible to the learner only', async () => {
    const a = await learnerWithAccess(t, 'a@example.com'); const b = await learnerWithAccess(t, 'b@example.com');
    await start(a.cookie);
    const project = await t.prisma.learnerProject.findFirstOrThrow();
    await expect(svc.recordDefense({ projectId: project.id, format: 'recorded', questions: ['Why?'], changeTaskResult: 'ok', outcome: 'passed', reviewer: 'cli:test' })).rejects.toThrow(/recording URL/);
    await svc.recordDefense({ projectId: project.id, format: 'live', questions: ['Why a unique index?'], changeTaskResult: 'Added a column and a test in 20 minutes', outcome: 'passed', reviewer: 'cli:test' });
    const mine = (await getAs(t, a.cookie, `${CAP}/defenses`).expect(200)).body.items;
    expect(mine).toHaveLength(1); expect(mine[0]).toMatchObject({ outcome: 'passed', format: 'live' });
    expect(JSON.stringify(mine)).not.toContain('cli:test'); // reviewer identity is not exposed
    await start(b.cookie);
    expect((await getAs(t, b.cookie, `${CAP}/defenses`).expect(200)).body.items).toHaveLength(0);
  });

  it('portfolio: private by default, consent publishes only the chosen items, revoke returns 404, nothing private leaks', async () => {
    const a = await learnerWithAccess(t, 'ada.private@example.com'); const b = await learnerWithAccess(t, 'b@example.com');
    await start(a.cookie); await start(b.cookie);
    const mine = (await postAs(t, a.cookie, `${CAP}/decision-records`).send(record).expect(201)).body;
    const secret = (await postAs(t, a.cookie, `${CAP}/decision-records`).send({ ...record, title: 'SECRET unshared record', context: 'private context' }).expect(201)).body;
    const bRecord = (await postAs(t, b.cookie, `${CAP}/decision-records`).send({ ...record, title: 'Bs record' }).expect(201)).body;
    await postAs(t, a.cookie, `${CAP}/ai-disclosure`).expect(404); // POST is not a route; the disclosure stays private
    await put(t, a.cookie, `${CAP}/ai-disclosure`).send({ toolsUsed: 'PRIVATE-TOOL', usedFor: 'x', verified: 'y' }).expect(200);
    const P = `${A}/me/portfolio`;

    await getAs(t, a.cookie, `${A}/portfolios/ada-codes`).expect(404); // nothing exists yet
    await postAs(t, a.cookie, `${P}/consent`).send({ confirm: true }).expect(404); // no portfolio to publish
    // bad slug, someone else's item, and duplicate items are all rejected
    await put(t, a.cookie, P).send({ slug: 'A', headline: 'h', items: [] }).expect(400);
    await put(t, a.cookie, P).send({ slug: 'ada-codes', headline: 'h', items: [{ kind: 'decision_record', refId: bRecord.id }] }).expect(404);
    await put(t, a.cookie, P).send({ slug: 'ada-codes', headline: 'h', items: [{ kind: 'decision_record', refId: mine.id }, { kind: 'decision_record', refId: mine.id }] }).expect(400);
    const project = await t.prisma.learnerProject.findFirstOrThrow({ where: { title: 'My ledger', userId: a.userId } });
    await put(t, a.cookie, P).send({ slug: 'ada-codes', headline: 'Backend learner', items: [{ kind: 'capstone_project', refId: project.id }, { kind: 'decision_record', refId: mine.id }] }).expect(200);
    await getAs(t, a.cookie, `${A}/portfolios/ada-codes`).expect(404); // saved, still private
    await postAs(t, a.cookie, `${P}/consent`).send({}).expect(400); // consent must be explicit
    await postAs(t, a.cookie, `${P}/consent`).send({ confirm: true }).expect(200);

    const pub = await get(t.app, `${A}/portfolios/ada-codes`).expect(200); // no cookie: truly public
    expect(pub.body.headline).toBe('Backend learner');
    expect(pub.body.items.map((i: { kind: string }) => i.kind)).toEqual(['capstone_project', 'decision_record']);
    const text = JSON.stringify(pub.body);
    for (const leak of ['SECRET', 'private context', 'PRIVATE-TOOL', 'ada.private@example.com', a.userId, 'Bs record', 'cli:']) expect(text).not.toContain(leak);
    expect(secret.id).toBeTruthy();
    // the slug is taken by another learner's editor
    await put(t, b.cookie, P).send({ slug: 'ada-codes', headline: 'x', items: [] }).expect(409);

    // revoke => 404 immediately; re-saving does not republish; consenting again does
    await postAs(t, a.cookie, `${P}/revoke`).expect(200);
    await getAs(t, a.cookie, `${A}/portfolios/ada-codes`).expect(404);
    await put(t, a.cookie, P).send({ slug: 'ada-codes', headline: 'Edited', items: [{ kind: 'decision_record', refId: mine.id }] }).expect(200);
    await get(t.app, `${A}/portfolios/ada-codes`).expect(404);
    const row = await t.prisma.portfolio.findFirstOrThrow();
    expect(row).toMatchObject({ isPublic: false }); expect(row.revokedAt).not.toBeNull(); expect(row.consentedAt).not.toBeNull();
    await postAs(t, a.cookie, `${P}/consent`).send({ confirm: true }).expect(200);
    expect((await get(t.app, `${A}/portfolios/ada-codes`).expect(200)).body.headline).toBe('Edited');
    await get(t.app, `${A}/portfolios/does-not-exist`).expect(404);
    // another learner cannot see or change my portfolio state
    expect((await getAs(t, b.cookie, P).expect(200)).body.portfolio).toBeNull();
  });
});
