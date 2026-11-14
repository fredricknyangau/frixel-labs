import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetAllData, RESET_KEEP, RESET_KEEP_ADMIN, RESET_SCHEMAS } from '../../src/cli/commands/reset-database.command.js';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { FIXTURE_DIR } from '../support/content.js';
import { createLearner } from '../support/http.js';
import { createStaff, signInWithRecovery } from '../support/staff.js';

describe('reset-database (one-off clean slate, keeps one admin)', () => {
  let t: TestApp; let audit: AuditService;
  beforeAll(async () => { t = await createTestApp(); audit = t.app.get(AuditService, { strict: false }); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  const run = (keepAdminEmail: string) => resetAllData(t.prisma, audit, { reason: 'clean slate test', runBy: 'test', keepAdminEmail });
  const truncateRefused = () => t.prisma.$executeRaw`TRUNCATE platform.audit_events`.then(() => false, () => true);

  /** Row snapshot of the five kept tables for one user (ids and timestamps included, so "survives untouched" is exact). */
  async function keptRows(userId: string) {
    const [users, roles, passwords, factors, codes] = await Promise.all([
      t.prisma.$queryRaw`SELECT * FROM identity.users WHERE id = ${userId}::uuid`,
      t.prisma.$queryRaw`SELECT * FROM identity.user_roles WHERE user_id = ${userId}::uuid ORDER BY role`,
      t.prisma.$queryRaw`SELECT * FROM identity.password_credentials WHERE user_id = ${userId}::uuid`,
      t.prisma.$queryRaw`SELECT * FROM identity.mfa_factors WHERE user_id = ${userId}::uuid`,
      t.prisma.$queryRaw`SELECT * FROM identity.mfa_recovery_codes WHERE user_id = ${userId}::uuid ORDER BY code_hash`,
    ]);
    return { users, roles, passwords, factors, codes };
  }

  it('keeps the chosen admin, empties everything else, keeps the audit log append-only and records the reset', async () => {
    const keep = await createStaff(t, 'keep@example.test', 'admin');
    const other = await createStaff(t, 'other-admin@example.test', 'admin');
    await createLearner(t, 'learner@example.test');
    await t.app.get(PublishService, { strict: false }).publish(FIXTURE_DIR);
    await t.prisma.$transaction((tx) => audit.record(tx, { actor: null, action: 'test.before_reset', targetType: 'test' }));
    const methods = await t.prisma.studyMethod.count();
    expect(methods).toBeGreaterThan(0);
    expect(await t.prisma.course.count()).toBeGreaterThan(0);
    expect(await t.prisma.session.count()).toBeGreaterThan(0);
    const before = await keptRows(keep.userId);
    expect((before.codes as unknown[]).length).toBe(keep.recoveryCodes.length);

    const { tablesEmptied, keptAdminUserId } = await run('KEEP@example.test'); // email match is case-insensitive
    expect(keptAdminUserId).toBe(keep.userId);

    // the kept admin's rows survive untouched, and are the only rows left in the five kept tables
    expect(await keptRows(keep.userId)).toEqual(before);
    expect(await t.prisma.user.count()).toBe(1);
    expect(await t.prisma.userRole.count({ where: { userId: { not: keep.userId } } })).toBe(0);
    expect(await t.prisma.userRole.count({ where: { userId: keep.userId, role: 'admin' } })).toBe(1);
    expect(await t.prisma.passwordCredential.count()).toBe(1);
    expect(await t.prisma.mfaFactor.count()).toBe(1);
    expect(await t.prisma.mfaRecoveryCode.count()).toBe(keep.recoveryCodes.length);
    expect(await t.prisma.user.count({ where: { id: other.userId } })).toBe(0);

    // every other table in the four schemas is empty, except study_methods and the audit log; the TS constants and the DO block agree
    const kept = new Set<string>([...RESET_KEEP, ...RESET_KEEP_ADMIN, 'platform.audit_events']);
    const tables = await t.prisma.$queryRaw<{ schemaname: string; tablename: string }[]>`
      SELECT schemaname, tablename FROM pg_tables WHERE schemaname = ANY (${[...RESET_SCHEMAS]}::text[])`;
    const notEmpty: string[] = [];
    for (const { schemaname, tablename } of tables) {
      const name = `${schemaname}.${tablename}`;
      if (kept.has(name)) continue;
      const rows = await t.prisma.$queryRaw<{ has: boolean }[]>`SELECT (xpath('/row/c/text()', query_to_xml(format('SELECT EXISTS (SELECT 1 FROM %I.%I) AS c', ${schemaname}::text, ${tablename}::text), false, true, '')))[1]::text::boolean AS has`;
      if (rows[0]!.has) notEmpty.push(name);
    }
    expect(notEmpty).toEqual([]);
    expect(tablesEmptied).toBe(tables.length - RESET_KEEP.length - RESET_KEEP_ADMIN.length);
    expect(await t.prisma.studyMethod.count()).toBe(methods);

    // the new audit log holds exactly the reset event, with the kept admin's id and never the email
    const events = await t.prisma.auditEvent.findMany();
    expect(events.map((e) => e.action)).toEqual(['platform.database.reset']);
    expect(events[0]!.reason).toBe('clean slate test');
    expect((events[0]!.after as { kept_admin_user_id: string }).kept_admin_user_id).toBe(keep.userId);
    expect(JSON.stringify(events[0])).not.toContain('example.test');

    // the append-only guard is back on
    expect(await truncateRefused()).toBe(true);

    // the kept admin can still sign in: password, then a saved recovery code
    expect(await t.prisma.session.count()).toBe(0); // every session was wiped
    const cookie = await signInWithRecovery(t, keep, keep.recoveryCodes[0]!);
    expect(cookie).toBeTruthy();
    // sign-in (password, then MFA verify) may rotate the session row, so assert ownership rather than an exact count
    expect(await t.prisma.session.count({ where: { userId: { not: keep.userId } } })).toBe(0);
    expect(await t.prisma.session.count({ where: { userId: keep.userId, revokedAt: null } })).toBeGreaterThanOrEqual(1);
  });

  describe('refuses, and changes nothing', () => {
    const cases: { name: string; email: string; setup: () => Promise<void>; message: RegExp }[] = [
      { name: 'an unknown email', email: 'nobody@example.test', setup: async () => { await createStaff(t, 'real-admin@example.test'); }, message: /no user has that email/ },
      { name: 'a non-admin', email: 'learner@example.test', setup: async () => { await createStaff(t, 'real-admin@example.test'); await createLearner(t, 'learner@example.test'); }, message: /does not have the admin role/ },
      { name: 'an admin without an authenticator', email: 'nomfa@example.test', setup: async () => { await createLearner(t, 'nomfa@example.test', { role: 'admin' }); }, message: /no confirmed authenticator/ },
      {
        name: 'an admin whose authenticator was never confirmed',
        email: 'half@example.test',
        setup: async () => {
          const { userId } = await createLearner(t, 'half@example.test', { role: 'admin' });
          await t.prisma.$executeRaw`INSERT INTO identity.mfa_factors (user_id, secret_ciphertext) VALUES (${userId}::uuid, 'v1:x:y:z')`;
        },
        message: /no confirmed authenticator/,
      },
      {
        name: 'a disabled admin',
        email: 'disabled@example.test',
        setup: async () => {
          const s = await createStaff(t, 'disabled@example.test');
          await t.prisma.$executeRaw`UPDATE identity.users SET status = 'disabled' WHERE id = ${s.userId}::uuid`;
        },
        message: /not active/,
      },
    ];

    it.each(cases)('$name', async ({ email, setup, message }) => {
      await setup();
      await t.app.get(PublishService, { strict: false }).publish(FIXTURE_DIR);
      await t.prisma.$transaction((tx) => audit.record(tx, { actor: null, action: 'test.before_reset', targetType: 'test' }));
      const counts = async () => ({
        users: await t.prisma.user.count(),
        sessions: await t.prisma.session.count(),
        courses: await t.prisma.course.count(),
        audit: await t.prisma.auditEvent.count(),
      });
      const before = await counts();

      await expect(run(email)).rejects.toThrow(message);

      expect(await counts()).toEqual(before);
      expect(await truncateRefused()).toBe(true);
    });
  });
});
