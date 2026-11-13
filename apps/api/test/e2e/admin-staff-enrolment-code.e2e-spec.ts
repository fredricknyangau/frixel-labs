import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../src/modules/platform/index.js';
import { EnrolmentTokenService } from '../../src/modules/identity/services/enrolment-token.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { cookieFrom, createLearner, get, login, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { codeFor, createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
const NIL = '018f0000-0000-7000-8000-00000000dead';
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
  admin = await createStaff(t, email('admin'), 'admin');
});

const issue = (who: { cookie: string }, id: string, body: Record<string, unknown> = { reason: 'New starter' }) =>
  post(t.app, `${ADMIN}/staff/${id}/enrolment-code`).set('Cookie', who.cookie).send(body);
const ageStepUp = (userId: string) =>
  t.prisma.$executeRaw`UPDATE identity.session_mfa SET step_up_at = now() - interval '11 minutes' WHERE session_id IN (SELECT id FROM identity.sessions WHERE user_id = ${userId}::uuid)`;
const auditRows = (targetId: string) => t.prisma.auditEvent.findMany({ where: { action: 'identity.staff.enrolment_code_issued', targetId } });

/** Staff who has not enrolled yet (a role, a password, no authenticator). */
async function newStarter(prefix: string, role: 'admin' | 'instructor' = 'instructor') {
  const { userId } = await createLearner(t, email(prefix), { role });
  return { userId, email: email(prefix) };
}

describe('POST /admin/staff/:id/enrolment-code: authorization', () => {
  it('401 anonymous, 403 learner, 403 instructor (admin only); nothing is issued', async () => {
    const target = await newStarter('target');
    const instructor = await createStaff(t, email('inst'), 'instructor');
    await createLearner(t, email('plain'));
    const learner = { cookie: await loginCookie(t, email('plain')) };
    expect((await post(t.app, `${ADMIN}/staff/${target.userId}/enrolment-code`).send({ reason: 'x' })).status).toBe(401);
    expect((await issue(learner, target.userId)).status).toBe(403);
    expect((await issue(instructor, target.userId)).status).toBe(403);
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: target.userId } })).toBe(0);
    expect(await auditRows(target.userId)).toHaveLength(0);
  });

  it('needs a fresh step-up: stale -> 401 step_up_required and nothing issued; after a step-up it works', async () => {
    const target = await newStarter('stale');
    await ageStepUp(admin.userId);
    const stale = await issue(admin, target.userId);
    expect(stale.status).toBe(401);
    expect(stale.body.error.code).toBe('step_up_required');
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: target.userId } })).toBe(0);
    expect(await auditRows(target.userId)).toHaveLength(0);
    await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', admin.cookie).send({ code: codeFor(admin.secret, 1) }).expect(204);
    await issue(admin, target.userId).expect(201);
  });
});

describe('POST /admin/staff/:id/enrolment-code: behaviour', () => {
  it('returns the code once with its expiry; the code really enrols; only the hash is stored; no-store', async () => {
    const target = await newStarter('happy');
    const res = await issue(admin, target.userId).expect(201);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(Object.keys(res.body).sort()).toEqual(['code', 'expires_at']); // no email, no id
    const code = res.body.code as string;
    expect(code).toHaveLength(43);
    const hours = (new Date(res.body.expires_at as string).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);

    const row = await t.prisma.mfaEnrolmentToken.findFirstOrThrow({ where: { userId: target.userId } });
    expect(row.tokenHash).toHaveLength(64);
    expect(row.tokenHash).not.toContain(code);
    expect(row.createdBy).toBe(`admin:${admin.userId}`);

    const cookie = cookieFrom(await login(t, target.email));
    await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', cookie).send({ password: STRONG_PASSWORD, enrolmentToken: code }).expect(200);
  });

  it('writes one audit row (actor, reason, expiry) and the code is nowhere in it, in the audit API, or in the logs', async () => {
    const target = await newStarter('audit');
    const writes: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: unknown) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stdout.write);
    let code: string;
    try {
      code = (await issue(admin, target.userId, { reason: 'Joins on Monday' }).expect(201)).body.code as string;
    } finally {
      spy.mockRestore();
    }
    const rows = await auditRows(target.userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actorUserId).toBe(admin.userId);
    expect(rows[0]!.actorRole).toBe('admin');
    expect(rows[0]!.reason).toBe('Joins on Monday');
    expect(Object.keys(rows[0]!.after as object).sort()).toEqual(['expires_at', 'issued_by']);
    const hash = (await t.prisma.mfaEnrolmentToken.findFirstOrThrow({ where: { userId: target.userId } })).tokenHash;
    for (const text of [JSON.stringify(rows[0]), JSON.stringify((await get(t.app, `${ADMIN}/audit?limit=100`).set('Cookie', admin.cookie).expect(200)).body), writes.join('')]) {
      expect(text).not.toContain(code);
      expect(text).not.toContain(hash);
    }
  });

  it('validation: reason required, unknown fields refused, malformed id -> 400', async () => {
    const target = await newStarter('invalid');
    await issue(admin, target.userId, {}).expect(400);
    await issue(admin, target.userId, { reason: '   ' }).expect(400);
    await issue(admin, target.userId, { reason: 'x'.repeat(501) }).expect(400);
    await issue(admin, target.userId, { reason: 'x', userId: admin.userId }).expect(400); // mass assignment
    await issue(admin, 'not-a-uuid').expect(400);
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: target.userId } })).toBe(0);
  });

  it('404 for an unknown user; the same answer as the CLI service', async () => {
    await issue(admin, NIL).expect(404);
    expect(await auditRows(NIL)).toHaveLength(0);
  });

  it('409: yourself, a learner, a disabled account, someone who already has an authenticator', async () => {
    const self = await issue(admin, admin.userId);
    expect(self.status).toBe(409);
    expect(self.body.error.message).toMatch(/yourself/);
    const learner = await createLearner(t, email('learner'));
    await issue(admin, learner.userId).expect(409);
    const off = await newStarter('off');
    await t.prisma.$executeRaw`UPDATE identity.users SET status = 'disabled' WHERE id = ${off.userId}::uuid`;
    await issue(admin, off.userId).expect(409);
    const enrolled = await createStaff(t, email('done'), 'instructor');
    await issue(admin, enrolled.userId).expect(409);
    const ids = [admin.userId, learner.userId, off.userId, enrolled.userId];
    expect(await t.prisma.auditEvent.count({ where: { action: 'identity.staff.enrolment_code_issued', targetId: { in: ids } } })).toBe(0);
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: { in: [admin.userId, learner.userId, off.userId] }, usedAt: null } })).toBe(0);
  });

  it('after a reset the target can get a new code; a newer code replaces the older one', async () => {
    const target = await createStaff(t, email('lost'), 'instructor');
    await post(t.app, `${ADMIN}/staff/${target.userId}/mfa/reset`).set('Cookie', admin.cookie).send({ reason: 'Lost phone' }).expect(204);
    const first = (await issue(admin, target.userId).expect(201)).body.code as string;
    const second = (await issue(admin, target.userId, { reason: 'Sent to the wrong chat' }).expect(201)).body.code as string;
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: target.userId, usedAt: null } })).toBe(1);
    const cookie = cookieFrom(await login(t, target.email));
    const begin = (c: string) => post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', cookie).send({ password: STRONG_PASSWORD, enrolmentToken: c });
    expect((await begin(first)).status).toBe(403);
    await begin(second).expect(200);
    expect(await auditRows(target.userId)).toHaveLength(2);
  });

  it('concurrent issues for one person serialise: both answer 201 and exactly one unused code remains', async () => {
    const target = await newStarter('race');
    const second = await createStaff(t, email('admin2'), 'admin');
    const [a, b] = await Promise.all([issue(admin, target.userId), issue(second, target.userId)]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { userId: target.userId, usedAt: null } })).toBe(1);
    expect(await auditRows(target.userId)).toHaveLength(2);
  });

  it('a failure while writing the audit row rolls back the new code and keeps the previous one valid', async () => {
    const target = await newStarter('rollback');
    const earlier = (await t.app.get(EnrolmentTokenService).issue({ email: target.email, createdBy: 'test' })).token;
    const audit = t.app.get(AuditService);
    const original = audit.record.bind(audit);
    const spy = vi.spyOn(audit, 'record').mockImplementation(async (tx, input) => {
      if (input.action === 'identity.staff.enrolment_code_issued') throw new Error('boom after the change');
      return original(tx, input);
    });
    const res = await issue(admin, target.userId);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('boom');
    expect(await auditRows(target.userId)).toHaveLength(0);
    const rows = await t.prisma.mfaEnrolmentToken.findMany({ where: { userId: target.userId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.createdBy).toBe('test'); // the earlier code is untouched
    const cookie = cookieFrom(await login(t, target.email));
    await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', cookie).send({ password: STRONG_PASSWORD, enrolmentToken: earlier }).expect(200);
  });
});
