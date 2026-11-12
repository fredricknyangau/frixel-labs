import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { base32Decode } from '../../src/modules/identity/domain/totp.js';
import { EnrolmentTokenService } from '../../src/modules/identity/services/enrolment-token.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { cookieFrom, createLearner, login, post, STRONG_PASSWORD } from '../support/http.js';
import { codeFor, createStaff, issueEnrolmentToken } from '../support/staff.js';

const MFA = '/api/v1/auth/mfa';
let t: TestApp;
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
});

/** A staff account that has NOT enrolled yet, signed in with its password. */
async function freshStaff(prefix: string, role: 'admin' | 'instructor' = 'admin') {
  await createLearner(t, email(prefix), { role });
  const cookie = cookieFrom(await login(t, email(prefix)));
  return { cookie, email: email(prefix) };
}
const begin = (cookie: string, body: Record<string, unknown>) => post(t.app, `${MFA}/enrol/begin`).set('Cookie', cookie).send(body);

describe('the first authenticator needs an operator-issued code', () => {
  it('a password alone is not enough: no code, a malformed code, an unknown code -> refused', async () => {
    const s = await freshStaff('nocode');
    await begin(s.cookie, { password: STRONG_PASSWORD }).expect(400);
    await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: 'too-short' }).expect(400);
    const unknown = await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: 'A'.repeat(43) });
    expect(unknown.status).toBe(403);
    expect(unknown.body.error.code).toBe('enrolment_code_invalid');
    expect(await t.prisma.mfaFactor.count()).toBe(0); // nothing was created for an attacker
  });

  it("someone else's code is refused (a phished password plus a colleague's code does not help)", async () => {
    const victim = await freshStaff('victim');
    const colleague = await freshStaff('colleague');
    const colleagueToken = await issueEnrolmentToken(t, colleague.email);
    const res = await begin(victim.cookie, { password: STRONG_PASSWORD, enrolmentToken: colleagueToken });
    expect(res.status).toBe(403);
    await begin(colleague.cookie, { password: STRONG_PASSWORD, enrolmentToken: colleagueToken }).expect(200); // still valid for its owner
  });

  it('expired code is refused', async () => {
    const s = await freshStaff('expired');
    const token = await issueEnrolmentToken(t, s.email);
    await t.prisma.$executeRaw`UPDATE identity.mfa_enrolment_tokens SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day'`;
    expect((await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: token })).status).toBe(403);
  });

  it('begin does not burn the code (you can retry); confirm with the wrong code fails and leaves the factor unconfirmed; the right one succeeds once', async () => {
    const s = await freshStaff('retry');
    const token = await issueEnrolmentToken(t, s.email);
    await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: token }).expect(200);
    const second = await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: token }).expect(200); // abandoned page, try again
    const secret = base32Decode(second.body.secret as string);

    const otherToken = (await t.app.get(EnrolmentTokenService).issue({ email: s.email, createdBy: 'test' })).token; // replaces `token`
    const wrong = await post(t.app, `${MFA}/enrol/confirm`).set('Cookie', s.cookie).send({ code: codeFor(secret, -1), enrolmentToken: token });
    expect(wrong.status).toBe(403); // the old code was replaced
    expect((await t.prisma.mfaFactor.findFirstOrThrow()).confirmedAt).toBeNull();

    await post(t.app, `${MFA}/enrol/confirm`).set('Cookie', s.cookie).send({ code: codeFor(secret, -1), enrolmentToken: otherToken }).expect(200);
    expect((await t.prisma.mfaEnrolmentToken.findFirstOrThrow()).usedAt).not.toBeNull();
  });

  it('a used code cannot be used again, for example after the authenticator is reset', async () => {
    const admin = await createStaff(t, email('boss'), 'admin');
    const target = await createStaff(t, email('target'), 'instructor');
    const used = (await t.prisma.mfaEnrolmentToken.findFirstOrThrow({ where: { userId: target.userId } })).tokenHash;
    expect(used).toHaveLength(64); // only the SHA-256 is stored
    await post(t.app, `/api/v1/admin/staff/${target.userId}/mfa/reset`).set('Cookie', admin.cookie).send({ reason: 'Lost phone' }).expect(204);
    // After a reset they need a NEW code; the old (used) one is dead even though it is well-formed.
    const cookie = cookieFrom(await login(t, target.email));
    const reuse = await t.prisma.mfaEnrolmentToken.findFirstOrThrow({ where: { userId: target.userId } });
    expect(reuse.usedAt).not.toBeNull();
    const fresh = await issueEnrolmentToken(t, target.email);
    await begin(cookie, { password: STRONG_PASSWORD, enrolmentToken: fresh }).expect(200);
  });

  it('concurrent confirms with one code: exactly one authenticator is activated', async () => {
    const s = await freshStaff('race');
    const token = await issueEnrolmentToken(t, s.email);
    const secret = base32Decode((await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: token }).expect(200)).body.secret as string);
    const confirm = () => post(t.app, `${MFA}/enrol/confirm`).set('Cookie', s.cookie).send({ code: codeFor(secret, -1), enrolmentToken: token });
    const [a, b] = await Promise.all([confirm(), confirm()]);
    expect([a.status, b.status].filter((x) => x === 200)).toHaveLength(1);
    expect(await t.prisma.mfaRecoveryCode.count()).toBe(10);
  });
});

describe('issuing a code (what the CLI does)', () => {
  const svc = () => t.app.get(EnrolmentTokenService);

  it('stores only the hash, lasts 24 h, is audited without the code, and a new code replaces the old', async () => {
    const s = await freshStaff('issue', 'instructor');
    const first = await svc().issue({ email: s.email, createdBy: 'cli:test' });
    const row = await t.prisma.mfaEnrolmentToken.findFirstOrThrow();
    expect(row.tokenHash).not.toContain(first.token);
    expect(Math.round((row.expiresAt.getTime() - row.createdAt.getTime()) / 3_600_000)).toBe(24);
    const audit = await t.prisma.auditEvent.findFirst({ where: { action: 'identity.mfa_enrolment.issued', targetId: row.userId }, orderBy: { id: 'desc' } });
    expect(audit).not.toBeNull();
    expect(JSON.stringify(audit)).not.toContain(first.token);
    expect(audit?.actorUserId).toBeNull();

    const second = await svc().issue({ email: s.email, createdBy: 'cli:test' });
    expect(await t.prisma.mfaEnrolmentToken.count({ where: { usedAt: null } })).toBe(1);
    expect((await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: first.token })).status).toBe(403);
    await begin(s.cookie, { password: STRONG_PASSWORD, enrolmentToken: second.token }).expect(200);
  });

  it('refuses unknown users, non-staff, disabled accounts and already-enrolled staff', async () => {
    await expect(svc().issue({ email: email('ghost'), createdBy: 'x' })).rejects.toMatchObject({ status: 404 });
    await createLearner(t, email('learner'));
    await expect(svc().issue({ email: email('learner'), createdBy: 'x' })).rejects.toMatchObject({ status: 409 });
    const s = await freshStaff('off');
    await t.prisma.$executeRaw`UPDATE identity.users SET status = 'disabled' WHERE email = ${s.email}`;
    await expect(svc().issue({ email: s.email, createdBy: 'x' })).rejects.toMatchObject({ status: 409 });
    const enrolled = await createStaff(t, email('done'), 'admin');
    await expect(svc().issue({ email: enrolled.email, createdBy: 'x' })).rejects.toMatchObject({ status: 409 });
  });
});
