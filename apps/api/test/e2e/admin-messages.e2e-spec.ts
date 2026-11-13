import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { FakeEmailProvider, FakeTelegramProvider } from '../support/fakes.js';
import { createLearner, get, loginCookie, post } from '../support/http.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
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
  admin = await createStaff(t, `msg-admin-${run}@example.com`, 'admin');
});

const as = (s: Staff, method: 'get' | 'post', path: string) => (method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`)).set('Cookie', s.cookie);

async function seed(status: string, extra: Record<string, unknown> = {}) {
  return t.prisma.outboundMessage.create({
    data: { channel: 'email', kind: 'request_received', dedupeKey: `seed-${randomBytes(4).toString('hex')}`, recipientHint: 'a•••••@example.com', status, payload: status === 'pending' ? new Uint8Array([1, 2, 3]) : null, ...extra },
  });
}

describe('authorization', () => {
  it('401 unauthenticated, 403 learner, 403 instructor on every messages route', async () => {
    const instructor = await createStaff(t, `msg-inst-${run}@example.com`, 'instructor');
    await createLearner(t, `msg-learner-${run}@example.com`);
    const learner = await loginCookie(t, `msg-learner-${run}@example.com`);
    const row = await seed('dead');
    const routes: ['get' | 'post', string, object?][] = [
      ['get', '/messages'], ['post', '/messages/test', { channel: 'email' }], ['post', `/messages/${row.id}/retry`],
    ];
    for (const [method, path, body] of routes) {
      const bare = method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`).send(body ?? {});
      expect((await bare).status, `${method} ${path} unauthenticated`).toBe(401);
      const asLearner = (method === 'get' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`).send(body ?? {})).set('Cookie', learner);
      expect((await asLearner).status, `${method} ${path} learner`).toBe(403);
      const asInstructor = as(instructor, method, path);
      expect((await (method === 'post' ? asInstructor.send(body ?? {}) : asInstructor)).status, `${method} ${path} instructor`).toBe(403);
    }
    expect(email.calls).toHaveLength(0);
  });
});

describe('list', () => {
  it('returns kind, masked recipient, status, attempts, error and times, never a payload, filtered by status', async () => {
    await seed('pending');
    await seed('sent', { sentAt: new Date(), attempts: 1 });
    await seed('dead', { lastError: 'gmail_http_400', attempts: 1 });
    const all = await as(admin, 'get', '/messages').expect(200);
    expect(all.body.items).toHaveLength(3);
    expect(all.body.counts).toEqual({ pending: 1, sending: 0, sent: 1, dead: 1 });
    for (const item of all.body.items) {
      expect(Object.keys(item).sort()).toEqual(['attempts', 'channel', 'created_at', 'id', 'kind', 'last_error', 'recipient', 'sent_at', 'status']);
      expect(item.recipient).toBe('a•••••@example.com');
    }
    expect(JSON.stringify(all.body)).not.toMatch(/payload|dedupe/i);
    const dead = await as(admin, 'get', '/messages?status=dead').expect(200);
    expect(dead.body.items).toHaveLength(1);
    expect(dead.body.items[0]).toMatchObject({ status: 'dead', last_error: 'gmail_http_400' });
    await as(admin, 'get', '/messages?status=bogus').expect(400);
  });

  it('paginates with a keyset cursor', async () => {
    for (let i = 0; i < 3; i++) await seed('sent');
    const first = await as(admin, 'get', '/messages?limit=2').expect(200);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.next_cursor).toBeTruthy();
    const second = await as(admin, 'get', `/messages?limit=2&cursor=${first.body.next_cursor}`).expect(200);
    expect(second.body.items).toHaveLength(1);
    expect(second.body.next_cursor).toBeNull();
  });
});

describe('retry', () => {
  it('a dead message has no payload, so retry answers 409 with the invite hint, and writes no audit row', async () => {
    const dead = await seed('dead');
    const res = await as(admin, 'post', `/messages/${dead.id}/retry`).send({}).expect(409);
    expect(res.body.error.message).toBe("This message can't be resent: issue a new invite instead");
    expect(await t.prisma.auditEvent.count({ where: { action: 'platform.message.retried', targetId: dead.id } })).toBe(0);
  });

  it('409 for a message that is not dead, 404 for an unknown id', async () => {
    const pending = await seed('pending');
    await as(admin, 'post', `/messages/${pending.id}/retry`).send({}).expect(409);
    await as(admin, 'post', '/messages/00000000-0000-4000-8000-000000000000/retry').send({}).expect(404);
  });

  it('moves a dead message that still has its payload back to pending, audited', async () => {
    const dead = await seed('dead', { payload: new Uint8Array([9, 9]), attempts: 6 });
    await as(admin, 'post', `/messages/${dead.id}/retry`).send({}).expect(204);
    expect(await t.prisma.outboundMessage.findUniqueOrThrow({ where: { id: dead.id } })).toMatchObject({ status: 'pending', attempts: 0, lastError: null });
    expect(await t.prisma.auditEvent.count({ where: { action: 'platform.message.retried', targetId: dead.id } })).toBe(1);
  });
});

describe('test send', () => {
  it('sends a test email to the sender itself and reports the result; audited without an address', async () => {
    const res = await as(admin, 'post', '/messages/test').send({ channel: 'email' }).expect(200);
    expect(res.body).toEqual({ channel: 'email', status: 'sent', error: null });
    expect(email.calls).toHaveLength(1);
    expect(email.calls[0]!.meta.kind).toBe('test');
    const rows = await t.prisma.auditEvent.findMany({ where: { action: 'platform.message.test_sent', actorUserId: admin.userId } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain('@');
  });

  it('sends a Telegram test, and reports a provider failure as failed with the code only', async () => {
    expect((await as(admin, 'post', '/messages/test').send({ channel: 'telegram' }).expect(200)).body.status).toBe('sent');
    email.results = [{ ok: false, retryable: false, code: 'gmail_http_403' }];
    const failed = await as(admin, 'post', '/messages/test').send({ channel: 'email' }).expect(200);
    expect(failed.body).toEqual({ channel: 'email', status: 'failed', error: 'gmail_http_403' });
  });

  it('says not_configured when the channel is off, and rejects an unknown channel', async () => {
    email.configured = false;
    expect((await as(admin, 'post', '/messages/test').send({ channel: 'email' }).expect(200)).body.status).toBe('not_configured');
    await as(admin, 'post', '/messages/test').send({ channel: 'sms' }).expect(400);
  });

  it('is throttled to 5 per 10 minutes per staff user', async () => {
    const other = await createStaff(t, `msg-throttle-${run}@example.com`, 'admin');
    for (let i = 0; i < 5; i++) await as(other, 'post', '/messages/test').send({ channel: 'telegram' }).expect(200);
    await as(other, 'post', '/messages/test').send({ channel: 'telegram' }).expect(429);
  });
});
