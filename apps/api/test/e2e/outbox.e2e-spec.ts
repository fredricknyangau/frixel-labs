import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService, OutboxService, requestReceivedEmail } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { FakeEmailProvider, FakeTelegramProvider } from '../support/fakes.js';
import { get, post } from '../support/http.js';
import { publishFixture } from '../support/learn.js';
import { createStaff, type Staff } from '../support/staff.js';

const A = '/api/v1/academy';
const ADMIN = '/api/v1/admin';
const run = randomBytes(3).toString('hex');
const email = new FakeEmailProvider();
const telegram = new FakeTelegramProvider();
let t: TestApp;
let outbox: OutboxService;
let admin: Staff;

beforeAll(async () => {
  t = await createTestApp({ emailProvider: email, telegramProvider: telegram });
  outbox = t.app.get(OutboxService);
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  vi.restoreAllMocks();
  email.reset();
  telegram.reset();
  await resetDatabase(t.prisma);
  await publishFixture(t);
  admin = await createStaff(t, `ob-admin-${run}@example.com`, 'admin');
  // Staff creation does not enqueue anything, but start every test from an empty outbox and fakes.
  await t.prisma.outboundMessage.deleteMany();
  email.reset();
});

const form = (over: Record<string, unknown> = {}) => ({
  name: 'Amina Wanjiru', email: `amina-${run}@example.com`, courseSlug: 'demo-course', experienceLevel: 'new_to_tech',
  hoursPerWeek: '4-7', device: 'phone', motivation: 'My private motivation sentence.', consent: true, ...over,
});
const submit = (over: Record<string, unknown> = {}) => post(t.app, `${A}/access-requests`).send(form(over));
const asAdmin = (method: 'get' | 'post', path: string) => (method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`)).set('Cookie', admin.cookie);
const kinds = async () => (await t.prisma.outboundMessage.findMany({ orderBy: { createdAt: 'asc' }, select: { kind: true } })).map((r) => r.kind).sort();
const requestIdOf = async (addr: string) => (await t.prisma.accessRequest.findFirstOrThrow({ where: { email: addr } })).id;
const tokenOf = (link: string) => /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)![1]!;

describe('access request outcomes', () => {
  it('a new request enqueues one request_received and one staff_new_request, and delivery sends them', async () => {
    const res = await submit().expect(202);
    expect(res.body).toEqual({ accepted: true });
    expect(await kinds()).toEqual(['request_received', 'staff_new_request']);

    const result = await outbox.tick();
    expect(result).toMatchObject({ sent: 2, failed: 0, dead: 0 });
    expect(email.calls).toHaveLength(1);
    expect(email.calls[0]!.message.to).toBe(`amina-${run}@example.com`);
    expect(email.calls[0]!.message.fromName).toBe('Frixel Academy');
    expect(email.calls[0]!.message.text).toContain('within 48 hours');
    expect(telegram.calls).toHaveLength(1);
  });

  it('Telegram never carries the applicant email, the motivation or the surname', async () => {
    await submit().expect(202);
    await outbox.tick();
    const text = telegram.calls[0]!.message.text;
    expect(text).toContain('Amina');
    expect(text).toContain('demo-course');
    expect(text).not.toContain(`amina-${run}`);
    expect(text).not.toContain('@');
    expect(text).not.toContain('private motivation');
    expect(text).not.toContain('Wanjiru');
  });

  it('a duplicate and the honeypot enqueue nothing and answer identically', async () => {
    const first = await submit().expect(202);
    const duplicate = await submit().expect(202);
    const bot = await submit({ email: `bot-${run}@example.com`, website: 'https://spam.example' }).expect(202);
    expect(duplicate.body).toEqual(first.body);
    expect(bot.body).toEqual(first.body);
    expect(duplicate.headers['content-type']).toBe(first.headers['content-type']);
    expect(await kinds()).toEqual(['request_received', 'staff_new_request']);
    expect(await t.prisma.accessRequest.count({ where: { email: `bot-${run}@example.com` } })).toBe(0);
  });

  it('Telegram is not enqueued when it is not configured; the email still is', async () => {
    telegram.configured = false;
    await submit().expect(202);
    expect(await kinds()).toEqual(['request_received']);
  });
});

describe('decisions and invites', () => {
  it('approve enqueues request_approved with the link and says the email is queued', async () => {
    await submit().expect(202);
    const id = await requestIdOf(`amina-${run}@example.com`);
    const res = await asAdmin('post', `/access-requests/${id}/decision`).send({ decision: 'approve', reason: 'Fits the pilot cohort' }).expect(200);
    expect(res.body.invite.email).toBe('queued');
    await outbox.tick();
    const approved = email.calls.find((c) => c.meta.kind === 'request_approved')!;
    expect(approved.message.text).toContain(res.body.invite.link);
    expect(approved.message.text).toContain('Demo course');
  });

  it('reject enqueues request_rejected and the email never contains the staff reason', async () => {
    await submit().expect(202);
    const id = await requestIdOf(`amina-${run}@example.com`);
    await asAdmin('post', `/access-requests/${id}/decision`).send({ decision: 'reject', reason: 'INTERNAL-REASON-XYZ not a fit' }).expect(200);
    await outbox.tick();
    const rejected = email.calls.find((c) => c.meta.kind === 'request_rejected')!;
    expect(rejected).toBeTruthy();
    expect(JSON.stringify(rejected.message)).not.toContain('INTERNAL-REASON-XYZ');
  });

  it('batch decisions use the same path: one message per request', async () => {
    await submit({ email: `b1-${run}@example.com` }).expect(202);
    await submit({ email: `b2-${run}@example.com` }).expect(202);
    const ids = [await requestIdOf(`b1-${run}@example.com`), await requestIdOf(`b2-${run}@example.com`)];
    const res = await asAdmin('post', '/access-requests/decisions').send({ ids, decision: 'approve', reason: 'Batch ok' }).expect(200);
    expect(res.body.results.map((r: { invite: { email: string } }) => r.invite.email)).toEqual(['queued', 'queued']);
    expect((await kinds()).filter((k) => k === 'request_approved')).toHaveLength(2);
  });

  it('create invite and reissue each enqueue invite_issued; a reissue sends a NEW email', async () => {
    const created = await asAdmin('post', '/invites').send({ email: `inv-${run}@example.com`, reason: 'Direct invite', courseSlug: 'demo-course' }).expect(201);
    expect(created.body.invite.email).toBe('queued');
    const reissued = await asAdmin('post', `/invites/${created.body.invite.id}/reissue`).send({ reason: 'Lost the first email' }).expect(201);
    expect(reissued.body.invite.email).toBe('queued');
    expect((await kinds()).filter((k) => k === 'invite_issued')).toHaveLength(2);
    await outbox.tick();
    const links = email.calls.map((c) => /https?:\/\/\S+\/invite\/[A-Za-z0-9_-]{43}/.exec(c.message.text)![0]);
    expect(new Set(links).size).toBe(2);
    expect(links).toContain(created.body.invite.link);
    expect(links).toContain(reissued.body.invite.link);
  });

  it('says not_configured and enqueues nothing when email is not configured', async () => {
    email.configured = false;
    const res = await asAdmin('post', '/invites').send({ email: `nc-${run}@example.com`, reason: 'Direct invite' }).expect(201);
    expect(res.body.invite.email).toBe('not_configured');
    expect(res.body.invite.link).toMatch(/\/invite\//); // Copy link keeps working
    expect(await kinds()).toEqual([]);
  });
});

describe('transactional guarantees', () => {
  it('a failing audit write rolls back the decision AND leaves no outbox row', async () => {
    await submit().expect(202);
    const id = await requestIdOf(`amina-${run}@example.com`);
    await t.prisma.outboundMessage.deleteMany();
    const audit = t.app.get(AuditService);
    const real = audit.record.bind(audit);
    vi.spyOn(audit, 'record').mockImplementation(async (tx, input) => {
      if (input.action === 'academy.request.approved') throw new Error('audit down');
      return real(tx, input);
    });
    await asAdmin('post', `/access-requests/${id}/decision`).send({ decision: 'approve', reason: 'Fits the pilot cohort' }).expect(500);
    expect(await t.prisma.outboundMessage.count()).toBe(0);
    expect(await t.prisma.accessRequestDecision.count()).toBe(0);
  });

  it('an enqueue inside a transaction that later throws leaves no row', async () => {
    await expect(
      t.prisma.$transaction(async (tx) => {
        await outbox.enqueueEmail(tx, { kind: 'request_received', dedupeKey: `rollback-${run}`, to: 'x@example.com', build: (c) => requestReceivedEmail({ siteUrl: c.siteUrl, name: 'X' }) });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await t.prisma.outboundMessage.count()).toBe(0);
  });

  it('enqueueing the same dedupe key twice stores one row', async () => {
    const enqueue = () =>
      t.prisma.$transaction((tx) => outbox.enqueueEmail(tx, { kind: 'request_received', dedupeKey: `same-${run}`, to: 'x@example.com', build: (c) => requestReceivedEmail({ siteUrl: c.siteUrl, name: 'X' }) }));
    expect(await enqueue()).toBe('queued');
    expect(await enqueue()).toBe('queued');
    expect(await t.prisma.outboundMessage.count()).toBe(1);
  });
});

describe('privacy at rest', () => {
  it('the raw invite token and the address appear nowhere in platform.outbound_messages', async () => {
    const created = await asAdmin('post', '/invites').send({ email: `secret-${run}@example.com`, reason: 'Direct invite' }).expect(201);
    const token = tokenOf(created.body.invite.link);
    const rows = await t.prisma.outboundMessage.findMany();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const bytes = Buffer.from(row.payload ?? []);
      expect(bytes.length).toBeGreaterThan(0);
      for (const needle of [token, `secret-${run}@example.com`, 'invite/']) {
        expect(bytes.includes(Buffer.from(needle)), `payload contains ${needle}`).toBe(false);
        expect(JSON.stringify({ ...row, payload: null })).not.toContain(needle);
      }
    }
    // the whole table as text, read by the database itself
    const counted = await t.prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM platform.outbound_messages m WHERE m::text LIKE ${`%${token}%`}`;
    expect(counted[0]!.n).toBe(0);
    expect(rows[0]!.recipientHint).not.toContain(`secret-${run}`);
    expect(rows[0]!.recipientHint).toMatch(/^s•+@example\.com$/);
  });

  it('the payload is NULL after a successful send and after the message dies', async () => {
    await submit().expect(202);
    email.results = [{ ok: false, retryable: false, code: 'gmail_http_400' }];
    const result = await outbox.tick();
    expect(result).toMatchObject({ sent: 1, dead: 1 });
    const rows = await t.prisma.outboundMessage.findMany();
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row.payload).toBeNull();
    expect(rows.find((r) => r.status === 'dead')).toMatchObject({ lastError: 'gmail_http_400', attempts: 1 });
    expect(rows.find((r) => r.status === 'sent')!.sentAt).toBeTruthy();
  });

  it('the purge deletes delivery records older than 90 days and keeps newer ones', async () => {
    await submit().expect(202);
    const old = await t.prisma.outboundMessage.findFirstOrThrow();
    await t.prisma.$executeRaw`UPDATE platform.outbound_messages SET created_at = now() - interval '91 days' WHERE id = ${old.id}::uuid`;
    expect(await outbox.purgeOld()).toBe(1);
    expect(await t.prisma.outboundMessage.count()).toBe(1);
  });
});

describe('delivery', () => {
  it('a retryable failure goes back to pending with the 1 minute backoff and the provider code', async () => {
    await submit().expect(202);
    email.results = [{ ok: false, retryable: true, code: 'gmail_http_503' }];
    const before = Date.now();
    await outbox.tick();
    const row = await t.prisma.outboundMessage.findFirstOrThrow({ where: { channel: 'email' } });
    expect(row).toMatchObject({ status: 'pending', attempts: 1, lastError: 'gmail_http_503' });
    expect(row.payload).not.toBeNull();
    expect(row.nextAttemptAt.getTime() - before).toBeGreaterThan(55_000);
    expect(row.nextAttemptAt.getTime() - before).toBeLessThan(70_000);
    // not due yet: another tick does not resend
    await outbox.tick();
    expect(email.calls).toHaveLength(1);
  });

  it('two concurrent poller ticks send each message exactly once', async () => {
    // 16 due rows: one tick claims 10 at most, so the second tick must take the rest without overlapping.
    await t.prisma.$transaction(async (tx) => {
      for (let i = 0; i < 16; i++) await outbox.enqueueTelegram(tx, { kind: 'staff_new_feedback', dedupeKey: `claim-${run}-${i}`, text: () => `message ${i}` });
    });
    await Promise.all([outbox.tick(), outbox.tick()]);
    await outbox.tick(); // anything left over
    expect(telegram.calls.map((c) => c.message.text).sort()).toEqual(Array.from({ length: 16 }, (_, i) => `message ${i}`).sort());
    expect(await t.prisma.outboundMessage.count({ where: { status: 'sent' } })).toBe(16);
  });

  it('a row stuck in sending past its lease goes back to pending and is sent', async () => {
    await submit().expect(202);
    await t.prisma.$executeRaw`UPDATE platform.outbound_messages SET status = 'sending', next_attempt_at = now() - interval '1 minute' WHERE channel = 'email'`;
    await outbox.tick();
    expect(email.calls).toHaveLength(1);
  });

  it('holds emails once 400 have been sent today (daily_cap) while Telegram still goes out', async () => {
    await t.prisma.outboundMessage.createMany({
      data: Array.from({ length: 400 }, (_, i) => ({ channel: 'email', kind: 'request_received', dedupeKey: `cap-${run}-${i}`, recipientHint: 'x•••••@example.com', status: 'sent', sentAt: new Date(), attempts: 1 })),
    });
    await submit().expect(202);
    const result = await outbox.tick();
    expect(email.calls).toHaveLength(0);
    expect(telegram.calls).toHaveLength(1);
    expect(result.held).toBe(1);
    const held = await t.prisma.outboundMessage.findFirstOrThrow({ where: { channel: 'email', status: 'pending' } });
    expect(held.lastError).toBe('daily_cap');
    expect(held.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });
});
