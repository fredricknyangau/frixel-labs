import { ModulesContainer, Reflector } from '@nestjs/core';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PERMISSIONS_KEY, STAFF_ONLY_KEY } from '../../src/modules/identity/decorators/permissions.decorator.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { cookieFrom, createLearner, get, login, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { codeFor, createStaff, issueEnrolmentToken, signInWithRecovery } from '../support/staff.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
});

const withCookie = (path: string, cookie: string) => get(t.app, path).set('Cookie', cookie);

describe('admin routes: authentication and authorization', () => {
  it('unauthenticated -> 401', async () => {
    await get(t.app, '/api/v1/admin/me').expect(401);
    await get(t.app, '/api/v1/admin/audit').expect(401);
  });

  it('learner -> 403 on every admin route', async () => {
    await createLearner(t, 'learner@example.com');
    const cookie = await loginCookie(t, 'learner@example.com');
    await withCookie('/api/v1/admin/me', cookie).expect(403);
    await withCookie('/api/v1/admin/audit', cookie).expect(403);
  });

  it('staff with a password-only session -> 401 mfa_required', async () => {
    await createLearner(t, 'admin@example.com', { role: 'admin' });
    const res = await login(t, 'admin@example.com');
    expect(res.body.mfa).toBe('enrol_required');
    const blocked = await withCookie('/api/v1/admin/me', cookieFrom(res)).expect(401);
    expect(blocked.body.error.code).toBe('mfa_required');
  });

  it('learner sign-in response is unchanged (no mfa field)', async () => {
    await createLearner(t, 'plain@example.com');
    const res = await login(t, 'plain@example.com');
    expect(Object.keys(res.body)).toEqual(['user']);
  });

  it('missing permission -> 403 (instructor cannot read the audit log); verified staff -> 200', async () => {
    const instructor = await createStaff(t, 'inst@example.com', 'instructor');
    const admin = await createStaff(t, 'admin@example.com', 'admin');
    await withCookie('/api/v1/admin/me', instructor.cookie).expect(200);
    await withCookie('/api/v1/admin/audit', instructor.cookie).expect(403);
    const me = await withCookie('/api/v1/admin/me', admin.cookie).expect(200);
    expect(me.body.permissions).toContain('platform.audit:read');
    await withCookie('/api/v1/admin/audit', admin.cookie).expect(200);
  });

  it('every admin route declares a permission or StaffOnly, and none returns learner-private data (ADR-0017)', async () => {
    // 1. Static: walk every controller route under /admin and require explicit authorization metadata.
    const reflector = new Reflector();
    const adminControllers = [...t.app.get(ModulesContainer).values()]
      .flatMap((m) => [...m.controllers.values()])
      .filter((w) => w.metatype && String(Reflect.getMetadata('path', w.metatype)).startsWith('admin'));
    expect(adminControllers.length).toBeGreaterThan(0);
    for (const wrapper of adminControllers) {
      const proto = Object.getPrototypeOf(wrapper.instance) as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (name === 'constructor' || typeof handler !== 'function' || Reflect.getMetadata('path', handler) === undefined) continue;
        const declared =
          reflector.get(PERMISSIONS_KEY, handler as () => void) !== undefined || reflector.get(STAFF_ONLY_KEY, handler as () => void) === true;
        expect(declared, `${wrapper.name}.${name} has no @RequirePermissions/@StaffOnly`).toBe(true);
      }
    }
    // 2. Dynamic: call every parameterless GET admin route as a full admin; scan every key of the body.
    const admin = await createStaff(t, 'walker@example.com', 'admin');
    for (const path of ['/api/v1/admin/me', '/api/v1/admin/audit']) {
      const res = await withCookie(path, admin.cookie).expect(200);
      assertNoLearnerPrivateData(res.body, path);
    }
  });
});

describe('staff MFA', () => {
  it('enrolment: wrong password / wrong code are refused; success rotates the session and returns 10 recovery codes', async () => {
    const { userId } = await createLearner(t, 'a@example.com', { role: 'admin' });
    const enrolmentToken = await issueEnrolmentToken(t, 'a@example.com');
    const first = cookieFrom(await login(t, 'a@example.com'));
    await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', first).send({ password: 'not-the-password!!', enrolmentToken }).expect(401);
    const begin = await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', first).send({ password: STRONG_PASSWORD, enrolmentToken }).expect(200);
    expect(begin.body.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
    const secret = Buffer.from((await import('../../src/modules/identity/domain/totp.js')).base32Decode(begin.body.secret));

    const bad = await post(t.app, '/api/v1/auth/mfa/enrol/confirm').set('Cookie', first).send({ code: '000000', enrolmentToken });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('invalid_mfa_code');

    const ok = await post(t.app, '/api/v1/auth/mfa/enrol/confirm').set('Cookie', first).send({ code: codeFor(secret, -1), enrolmentToken }).expect(200);
    expect(ok.body.recoveryCodes).toHaveLength(10);
    const second = cookieFrom(ok);
    expect(second).not.toBe(first);
    await withCookie('/api/v1/admin/me', first).expect(401); // old session revoked (fixation defence)
    await withCookie('/api/v1/admin/me', second).expect(200);

    // Secret encrypted at rest; recovery codes hashed; nothing sensitive in the audit row.
    const [factor] = await t.prisma.$queryRaw<{ secret_ciphertext: string }[]>`SELECT secret_ciphertext FROM identity.mfa_factors WHERE user_id = ${userId}::uuid`;
    expect(factor!.secret_ciphertext.startsWith('v1:')).toBe(true);
    expect(factor!.secret_ciphertext).not.toContain(begin.body.secret);
    const hashes = await t.prisma.$queryRaw<{ code_hash: string }[]>`SELECT code_hash FROM identity.mfa_recovery_codes WHERE user_id = ${userId}::uuid`;
    expect(hashes).toHaveLength(10);
    for (const code of ok.body.recoveryCodes as string[]) expect(hashes.some((h) => h.code_hash.includes(code.replace(/-/g, '')))).toBe(false);
    const audit = await t.prisma.auditEvent.findFirst({ where: { actorUserId: userId, action: 'identity.mfa.enrolled' } });
    expect(audit).not.toBeNull();
    const blob = JSON.stringify(audit);
    expect(blob).not.toContain(begin.body.secret);
    for (const code of ok.body.recoveryCodes as string[]) expect(blob).not.toContain(code);

    // Already enrolled: begin again is a conflict.
    await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', second).send({ password: STRONG_PASSWORD, enrolmentToken }).expect(409);
  });

  it('sign-in: verify_required -> TOTP verify works once; replaying the same code fails', async () => {
    const staff = await createStaff(t, 'b@example.com');
    const a = await login(t, staff.email);
    expect(a.body.mfa).toBe('verify_required');
    const code = codeFor(staff.secret, 0);
    const okRes = await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookieFrom(a)).send({ code }).expect(200);
    await withCookie('/api/v1/admin/me', cookieFrom(okRes)).expect(200);

    const b = await login(t, staff.email);
    const replay = await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookieFrom(b)).send({ code });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('invalid_mfa_code');
  });

  it('concurrent submissions of the same code: exactly one succeeds', async () => {
    const staff = await createStaff(t, 'c@example.com');
    const c1 = cookieFrom(await login(t, staff.email));
    const c2 = cookieFrom(await login(t, staff.email));
    const code = codeFor(staff.secret, 0);
    const results = await Promise.all(
      [c1, c2].map((c) => post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', c).send({ code })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it('recovery codes are single use', async () => {
    const staff = await createStaff(t, 'd@example.com');
    const code = staff.recoveryCodes[0]!;
    const cookie = await signInWithRecovery(t, staff, code);
    await withCookie('/api/v1/admin/me', cookie).expect(200);
    const again = cookieFrom(await login(t, staff.email));
    await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', again).send({ recoveryCode: code }).expect(401);
    const used = await t.prisma.auditEvent.findFirst({ where: { actorUserId: staff.userId, action: 'identity.mfa.recovery_code_used' } });
    expect(used).not.toBeNull();
    expect(JSON.stringify(used)).not.toContain(code);
  });

  it('repeated wrong codes lock the account out (429)', async () => {
    const staff = await createStaff(t, 'e@example.com');
    const cookie = cookieFrom(await login(t, staff.email));
    for (let i = 0; i < 5; i++) await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookie).send({ code: '000000' }).expect(401);
    const locked = await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookie).send({ code: codeFor(staff.secret, 0) });
    expect(locked.status).toBe(429);
  });

  it('verify needs exactly one of code / recoveryCode; learners cannot use MFA routes', async () => {
    const staff = await createStaff(t, 'f@example.com');
    const cookie = cookieFrom(await login(t, staff.email));
    await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookie).send({}).expect(400);
    await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookie).send({ code: '123456', recoveryCode: 'AAAA-AAAA-AAAA-AAAA' }).expect(400);
    await createLearner(t, 'l@example.com');
    const learner = await loginCookie(t, 'l@example.com');
    await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', learner).send({ password: STRONG_PASSWORD, enrolmentToken: 'A'.repeat(43) }).expect(403);
    const status = await withCookie('/api/v1/auth/mfa/status', learner).expect(200);
    expect(status.body.required).toBe(false);
  });

  it('step-up needs a fresh, NEW-step code and marks the session', async () => {
    const staff = await createStaff(t, 'g@example.com');
    const before = await withCookie('/api/v1/auth/mfa/status', staff.cookie).expect(200);
    expect(before.body.stepUpFresh).toBe(true); // verification itself counts as a fresh step-up
    // enrolment consumed step -1; step 0 and +1 are newer and valid.
    await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', staff.cookie).send({ code: codeFor(staff.secret, 1) }).expect(204);
    const replay = await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', staff.cookie).send({ code: codeFor(staff.secret, 1) });
    expect(replay.status).toBe(401);
    await post(t.app, '/api/v1/auth/mfa/step-up').set('Cookie', staff.cookie).send({ code: codeFor(staff.secret, 0) }).expect(401); // older than last used
  });

  it('MFA endpoints still pass through the global CSRF guard', async () => {
    const staff = await createStaff(t, 'h@example.com');
    await request(t.app.getHttpServer()).post('/api/v1/auth/mfa/step-up').set('Cookie', staff.cookie).send({ code: '123456' }).expect(403);
  });
});

describe('staff session policy', () => {
  it('staff: ~30 min idle / 12 h absolute; learner: 14 d / 30 d', async () => {
    const staff = await createStaff(t, 'i@example.com');
    const { userId: learnerId } = await createLearner(t, 'j@example.com');
    await login(t, 'j@example.com');
    const rows = await t.prisma.$queryRaw<{ user_id: string; idle_min: number; abs_hours: number }[]>`
      SELECT user_id::text, round(extract(epoch FROM (expires_at - created_at)) / 60)::int AS idle_min,
             round(extract(epoch FROM (absolute_expires_at - created_at)) / 3600)::int AS abs_hours
      FROM identity.sessions WHERE revoked_at IS NULL`;
    const s = rows.find((r) => r.user_id === staff.userId)!;
    const l = rows.find((r) => r.user_id === learnerId)!;
    expect(s.idle_min).toBeLessThanOrEqual(30);
    expect(s.abs_hours).toBe(12);
    expect(l.idle_min).toBe(14 * 24 * 60);
    expect(l.abs_hours).toBe(30 * 24);
  });

  it('an idle staff session stops working; MFA verification does not extend the absolute limit', async () => {
    const staff = await createStaff(t, 'k@example.com');
    const [row] = await t.prisma.$queryRaw<{ abs: Date }[]>`SELECT absolute_expires_at AS abs FROM identity.sessions WHERE user_id = ${staff.userId}::uuid AND revoked_at IS NULL`;
    const [first] = await t.prisma.$queryRaw<{ gap: number }[]>`SELECT extract(epoch FROM (${row!.abs}::timestamptz - min(created_at)))::int AS gap FROM identity.sessions WHERE user_id = ${staff.userId}::uuid`;
    expect(first!.gap).toBeLessThanOrEqual(12 * 3600); // anchored to the password login, not the MFA step
    await withCookie('/api/v1/admin/me', staff.cookie).expect(200);
    await t.prisma.$executeRaw`UPDATE identity.sessions SET expires_at = now() - interval '1 minute' WHERE user_id = ${staff.userId}::uuid`;
    await withCookie('/api/v1/admin/me', staff.cookie).expect(401);
  });
});

describe('audit log (ADR-0020)', () => {
  // platform.audit_events is append-only, so resetDatabase() cannot clear it: every run uses its own ids.
  const run = randomBytes(4).toString('hex');
  const audit = () => t.app.get(AuditService);
  const actorId = '018f0000-0000-7000-8000-000000000001';

  it('the audit row and the change commit together', async () => {
    await t.prisma.$transaction(async (tx) => {
      await tx.loginAttempt.create({ data: { accountKey: 'k-commit', ip: '127.0.0.1', succeeded: true } });
      await audit().record(tx, { actor: { userId: actorId, role: 'admin' }, action: 'test.thing.created', targetType: 'thing', targetId: `commit-${run}` });
    });
    expect(await t.prisma.loginAttempt.count({ where: { accountKey: 'k-commit' } })).toBe(1);
    expect(await t.prisma.auditEvent.count({ where: { targetId: `commit-${run}` } })).toBe(1);
  });

  it('a failure after the change rolls back BOTH the change and the audit row', async () => {
    await expect(
      t.prisma.$transaction(async (tx) => {
        await tx.loginAttempt.create({ data: { accountKey: 'k-fail-after', ip: '127.0.0.1', succeeded: true } });
        await audit().record(tx, { actor: { userId: actorId }, action: 'test.thing.created', targetType: 'thing', targetId: 'fail-after' });
        throw new Error('boom after the change');
      }),
    ).rejects.toThrow('boom');
    expect(await t.prisma.loginAttempt.count({ where: { accountKey: 'k-fail-after' } })).toBe(0);
    expect(await t.prisma.auditEvent.count({ where: { targetId: 'fail-after' } })).toBe(0);
  });

  it('a failing audit insert rolls the change back too (no unaudited change can commit)', async () => {
    await expect(
      t.prisma.$transaction(async (tx) => {
        await tx.loginAttempt.create({ data: { accountKey: 'k-audit-fails', ip: '127.0.0.1', succeeded: true } });
        // Reason longer than 500 characters violates the table CHECK at insert time.
        await audit().record(tx, { actor: null, action: 'test.thing.created', targetType: 'thing', reason: 'x'.repeat(501) });
      }),
    ).rejects.toThrow();
    expect(await t.prisma.loginAttempt.count({ where: { accountKey: 'k-audit-fails' } })).toBe(0);
  });

  it('requires a reason when the action is destructive; rejects malformed action names', async () => {
    await expect(
      t.prisma.$transaction((tx) => audit().record(tx, { actor: null, action: 'test.thing.deleted', targetType: 'thing', reasonRequired: true })),
    ).rejects.toThrow(/reason/i);
    await expect(
      t.prisma.$transaction((tx) => audit().record(tx, { actor: null, action: 'NotAnAction', targetType: 'thing' })),
    ).rejects.toThrow(/invalid audit action/);
  });

  it('is append-only: UPDATE, DELETE and TRUNCATE are refused', async () => {
    await t.prisma.$transaction((tx) => audit().record(tx, { actor: null, action: 'test.thing.created', targetType: 'thing', targetId: `append-only-${run}` }));
    await expect(t.prisma.$executeRaw`UPDATE platform.audit_events SET action = 'test.thing.changed'`).rejects.toThrow(/append-only/);
    await expect(t.prisma.$executeRaw`DELETE FROM platform.audit_events`).rejects.toThrow(/append-only/);
    await expect(t.prisma.$executeRaw`TRUNCATE platform.audit_events`).rejects.toThrow(/append-only/);
    expect(await t.prisma.auditEvent.count({ where: { targetId: `append-only-${run}` } })).toBe(1);
  });

  it('redacts credential-like fields before they are stored', async () => {
    await t.prisma.$transaction((tx) =>
      audit().record(tx, {
        actor: null,
        action: 'test.invite.created',
        targetType: 'invite',
        targetId: 'redact',
        after: { email: 'x@example.com', token: 'RAW-INVITE-TOKEN', nested: { password: 'hunter2', status: 'open' } },
      }),
    );
    const row = await t.prisma.auditEvent.findFirstOrThrow({ where: { targetId: 'redact' } });
    expect(JSON.stringify(row)).not.toMatch(/RAW-INVITE-TOKEN|hunter2/);
    expect(JSON.stringify(row.after)).toContain('x@example.com');
  });

  it('GET /admin/audit: keyset pagination covers every row exactly once, newest first; filters work; bad cursor -> 400', async () => {
    const admin = await createStaff(t, 'auditor@example.com');
    for (let i = 0; i < 7; i++) {
      await t.prisma.$transaction((tx) =>
        audit().record(tx, { actor: { userId: actorId, role: 'admin' }, action: i % 2 ? 'test.thing.created' : 'test.thing.updated', targetType: `page-test-${run}`, targetId: `p${i}` }),
      );
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await withCookie(`/api/v1/admin/audit?targetType=page-test-${run}&limit=3${cursor ? `&cursor=${cursor}` : ''}`, admin.cookie).expect(200);
      seen.push(...(res.body.items as { targetId: string }[]).map((r) => r.targetId));
      cursor = res.body.next_cursor as string | null;
      pages++;
    } while (cursor);
    expect(pages).toBe(3);
    expect(seen).toEqual(['p6', 'p5', 'p4', 'p3', 'p2', 'p1', 'p0']);

    const filtered = await withCookie(`/api/v1/admin/audit?targetType=page-test-${run}&action=test.thing.created`, admin.cookie).expect(200);
    expect((filtered.body.items as unknown[]).length).toBe(3);
    const byActor = await withCookie(`/api/v1/admin/audit?actor=${actorId}&limit=200`, admin.cookie).expect(200);
    expect((byActor.body.items as { actorUserId: string }[]).every((r) => r.actorUserId === actorId)).toBe(true);
    const future = await withCookie('/api/v1/admin/audit?from=2999-01-01T00:00:00Z', admin.cookie).expect(200);
    expect(future.body.items).toEqual([]);
    await withCookie('/api/v1/admin/audit?cursor=garbage', admin.cookie).expect(400);
    await withCookie('/api/v1/admin/audit?actor=not-a-uuid', admin.cookie).expect(400);
  });
});
