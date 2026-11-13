import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OutboxService, OutboxWorker } from '../../src/modules/platform/index.js';
import { LeadsService } from '../../src/modules/site/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { FakeEmailProvider, FakeTelegramProvider } from '../support/fakes.js';
import { createLearner, get, loginCookie, ORIGIN, post } from '../support/http.js';
import { createStaff, type Staff } from '../support/staff.js';

const SITE = '/api/v1/site/leads';
const ADMIN = '/api/v1/admin/site/leads';
const run = randomBytes(3).toString('hex');
const email = new FakeEmailProvider();
const telegram = new FakeTelegramProvider();
let t: TestApp;
let admin: Staff;

beforeAll(async () => {
  t = await createTestApp({ emailProvider: email, telegramProvider: telegram });
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  email.reset();
  telegram.reset();
  await resetDatabase(t.prisma);
  admin = await createStaff(t, `lead-admin-${run}@example.com`, 'admin');
  await t.prisma.outboundMessage.deleteMany();
});

const lead = (over: Record<string, unknown> = {}) => ({
  name: 'Joe Mwangi', email: `joe-${run}@example.com`, organisation: 'Acme Ltd', building: 'A delivery tracking system for riders.',
  stage: 'building', need: 'An independent review of our backend design.', context: 'architecture-review', consent: true, ...over,
});
const send = (over: Record<string, unknown> = {}) => post(t.app, SITE).send(lead(over));
const asAdmin = (method: 'get' | 'post', path = '') => (method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`)).set('Cookie', admin.cookie);
const kinds = async () => (await t.prisma.outboundMessage.findMany({ select: { kind: true } })).map((r) => r.kind).sort();

describe('POST /site/leads', () => {
  it('a new lead stores one row and enqueues one lead_received (Frixel Labs) and one staff_new_lead', async () => {
    const res = await send().expect(202);
    expect(res.body).toEqual({ accepted: true });
    const row = await t.prisma.lead.findFirstOrThrow();
    expect(row).toMatchObject({ name: 'Joe Mwangi', stage: 'building', status: 'new', context: 'architecture-review', organisation: 'Acme Ltd' });
    expect(row.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await kinds()).toEqual(['lead_received', 'staff_new_lead']);
    await t.app.get(OutboxService).tick();
    expect(email.calls).toHaveLength(1);
    expect(email.calls[0]!.message.fromName).toBe('Frixel Labs');
    expect(email.calls[0]!.message.to).toBe(`joe-${run}@example.com`);
    expect(email.calls[0]!.message.text).toContain('2 working days');
    expect(email.calls[0]!.message.html).toContain('/privacy"');
    expect(email.calls[0]!.message.html).not.toContain('/academy/privacy');
  });

  it('the Telegram alert has the first name, organisation, stage and a link, never the email or the message', async () => {
    await send().expect(202);
    await t.app.get(OutboxService).tick();
    const text = telegram.calls[0]!.message.text;
    expect(text).toContain('Joe');
    expect(text).toContain('Acme Ltd');
    expect(text).toContain('building now');
    for (const secret of [`joe-${run}`, '@', 'delivery tracking', 'independent review', 'Mwangi']) expect(text, secret).not.toContain(secret);
  });

  it('a duplicate and the honeypot store and enqueue nothing, with an identical 202', async () => {
    const first = await send().expect(202);
    const duplicate = await send().expect(202);
    const bot = await send({ email: `bot-${run}@example.com`, website: 'https://spam.example' }).expect(202);
    expect(duplicate.body).toEqual(first.body);
    expect(bot.body).toEqual(first.body);
    expect(await t.prisma.lead.count()).toBe(1);
    expect(await kinds()).toEqual(['lead_received', 'staff_new_lead']);
  });

  it('the same person can send a different message', async () => {
    await send().expect(202);
    await send({ need: 'A different question about our payments flow.' }).expect(202);
    expect(await t.prisma.lead.count()).toBe(2);
  });

  it('requires consent and validates like the form', async () => {
    await send({ consent: false }).expect(400);
    await post(t.app, SITE).send({ ...lead(), consent: undefined }).expect(400);
    await send({ email: 'not-an-email' }).expect(400);
    await send({ building: 'short' }).expect(400);
    await send({ need: 'short' }).expect(400);
    await send({ name: '' }).expect(400);
    await send({ stage: 'whenever' }).expect(400);
    await send({ context: 'Not A Slug' }).expect(400);
    await send({ building: 'x'.repeat(2001) }).expect(400);
    expect(await t.prisma.lead.count()).toBe(0);
    expect(await kinds()).toEqual([]);
  });

  it('applies the CSRF origin check', async () => {
    await request(t.app.getHttpServer()).post(SITE).send(lead()).expect(403);
    await request(t.app.getHttpServer()).post(SITE).set('Origin', 'https://evil.example').set('X-Frixel-Request', '1').send(lead()).expect(403);
    await request(t.app.getHttpServer()).post(SITE).set('Origin', ORIGIN).send(lead()).expect(403);
    expect(await t.prisma.lead.count()).toBe(0);
  });

  it('limits one network to 5 per hour, then 429 with Retry-After', async () => {
    for (let i = 0; i < 5; i++) await send({ email: `rl${i}-${run}@example.com` }).expect(202);
    const blocked = await send({ email: `rl6-${run}@example.com` }).expect(429);
    expect(blocked.headers['retry-after']).toBe('3600');
    expect(await t.prisma.lead.count()).toBe(5);
  });
});

describe('admin leads', () => {
  it('401 unauthenticated, 403 learners and instructors on every route', async () => {
    await send().expect(202);
    const id = (await t.prisma.lead.findFirstOrThrow()).id;
    const instructor = await createStaff(t, `lead-inst-${run}@example.com`, 'instructor');
    await createLearner(t, `lead-learner-${run}@example.com`);
    const learner = await loginCookie(t, `lead-learner-${run}@example.com`);
    const routes: ['get' | 'post', string][] = [['get', ''], ['get', `/${id}`], ['post', `/${id}/status`], ['post', `/${id}/reveal`], ['post', `/${id}/delete`]];
    for (const [method, path] of routes) {
      const req = (cookie?: string) => {
        const r = method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`).send({ status: 'closed', reason: 'x' });
        return cookie ? r.set('Cookie', cookie) : r;
      };
      expect((await req()).status, `${method} ${path} unauthenticated`).toBe(401);
      expect((await req(learner)).status, `${method} ${path} learner`).toBe(403);
      expect((await req(instructor.cookie)).status, `${method} ${path} instructor`).toBe(403);
    }
    expect(await t.prisma.lead.count()).toBe(1);
  });

  it('the list masks emails, omits the message text and the IP hash, and filters by status', async () => {
    await send().expect(202);
    await send({ email: `ann-${run}@example.com`, name: 'Ann Otieno' }).expect(202);
    const res = await asAdmin('get').expect(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.counts).toEqual({ new: 2, contacted: 0, closed: 0 });
    const body = JSON.stringify(res.body);
    for (const secret of [`joe-${run}`, `ann-${run}`, 'delivery tracking', 'ip_hash', 'ipHash']) expect(body, secret).not.toContain(secret);
    expect(res.body.items[0].email_masked).toMatch(/^[ja]•+@example\.com$/);
    expect((await asAdmin('get', '?status=contacted').expect(200)).body.items).toHaveLength(0);
    expect((await asAdmin('get', '?search=ann').expect(200)).body.items).toHaveLength(1);
    await asAdmin('get', '?status=bogus').expect(400);
  });

  it('the detail has the message with a masked email; unknown ids are 404', async () => {
    await send().expect(202);
    const id = (await t.prisma.lead.findFirstOrThrow()).id;
    const res = await asAdmin('get', `/${id}`).expect(200);
    expect(res.body.lead).toMatchObject({ building: 'A delivery tracking system for riders.', stage: 'building', status: 'new' });
    expect(JSON.stringify(res.body)).not.toContain(`joe-${run}`);
    await asAdmin('get', '/00000000-0000-4000-8000-000000000000').expect(404);
  });

  it('a status change is stored and audited without the note text', async () => {
    await send().expect(202);
    const id = (await t.prisma.lead.findFirstOrThrow()).id;
    await asAdmin('post', `/${id}/status`).send({ status: 'contacted', note: 'Called on Monday, PRIVATE-NOTE-TEXT' }).expect(204);
    expect(await t.prisma.lead.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'contacted', staffNote: 'Called on Monday, PRIVATE-NOTE-TEXT' });
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'site.lead.status_changed', targetId: id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ before: { status: 'new' }, after: { status: 'contacted', note_changed: true } });
    expect(JSON.stringify(rows)).not.toContain('PRIVATE-NOTE-TEXT');
    await asAdmin('post', `/${id}/status`).send({ status: 'archived' }).expect(400);
  });

  it('the reveal returns the address once, never cached, audited with the id only', async () => {
    await send().expect(202);
    const id = (await t.prisma.lead.findFirstOrThrow()).id;
    const res = await asAdmin('post', `/${id}/reveal`).send({}).expect(200);
    expect(res.body.email).toBe(`joe-${run}@example.com`);
    expect(res.headers['cache-control']).toMatch(/no-store/);
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'site.lead.email_revealed', targetId: id } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(`joe-${run}`);
    await asAdmin('post', '/00000000-0000-4000-8000-000000000000/reveal').send({}).expect(404);
  });

  it('delete needs a reason, removes the lead, and audits without any content', async () => {
    await send().expect(202);
    const id = (await t.prisma.lead.findFirstOrThrow()).id;
    await asAdmin('post', `/${id}/delete`).send({}).expect(400);
    expect(await t.prisma.lead.count()).toBe(1);
    await asAdmin('post', `/${id}/delete`).send({ reason: 'Data deletion request from the sender' }).expect(204);
    expect(await t.prisma.lead.count()).toBe(0);
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'site.lead.deleted', targetId: id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.reason).toBe('Data deletion request from the sender');
    const text = JSON.stringify(rows);
    for (const secret of [`joe-${run}`, 'delivery tracking', 'Mwangi']) expect(text, secret).not.toContain(secret);
    await asAdmin('get', `/${id}`).expect(404);
  });
});

describe('retention', () => {
  it('the purge deletes only leads last updated more than 12 months ago', async () => {
    await send({ email: `old-${run}@example.com` }).expect(202);
    await send({ email: `recent-${run}@example.com` }).expect(202);
    await send({ email: `edge-${run}@example.com` }).expect(202);
    await t.prisma.$executeRaw`UPDATE site.leads SET updated_at = now() - interval '13 months' WHERE email = ${`old-${run}@example.com`}::citext`;
    await t.prisma.$executeRaw`UPDATE site.leads SET updated_at = now() - interval '11 months' WHERE email = ${`edge-${run}@example.com`}::citext`;
    expect(await t.app.get(LeadsService).purgeExpired()).toBe(1);
    expect((await t.prisma.lead.findMany({ select: { email: true } })).map((l) => l.email).sort()).toEqual([`edge-${run}@example.com`, `recent-${run}@example.com`]);
  });

  it('the outbox poller runs the lead purge (registered by the Site module)', async () => {
    await send({ email: `polled-${run}@example.com` }).expect(202);
    await t.prisma.$executeRaw`UPDATE site.leads SET updated_at = now() - interval '13 months'`;
    await t.app.get(OutboxWorker).runOnce();
    expect(await t.prisma.lead.count()).toBe(0);
  });
});
