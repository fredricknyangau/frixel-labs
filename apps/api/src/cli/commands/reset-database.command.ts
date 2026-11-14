import { PrismaService } from '../../core/database/prisma.service.js';
import { AuditService } from '../../modules/platform/index.js';
import { CliUsageError, requireOption, type CliCommand } from '../types.js';

/** Schemas whose data is wiped. Prisma's own migration table lives outside them and is never touched. */
export const RESET_SCHEMAS = ['academy', 'identity', 'platform', 'site'] as const;
/** Reference data seeded by migrations (nothing re-creates it), so a reset keeps it whole. */
export const RESET_KEEP = ['academy.study_methods'] as const;
/** Identity tables pruned to the ONE kept admin: every other user's rows go. All of them reference only identity.users. */
export const RESET_KEEP_ADMIN = [
  'identity.users',
  'identity.user_roles',
  'identity.password_credentials',
  'identity.mfa_factors',
  'identity.mfa_recovery_codes',
] as const;

interface KeepCandidate { id: string; status: string; is_admin: boolean; mfa_confirmed: boolean }

/**
 * Empty every table in RESET_SCHEMAS except RESET_KEEP and RESET_KEEP_ADMIN, prune RESET_KEEP_ADMIN to one admin, then
 * record the reset as the first row of the new audit log, all in ONE transaction. The audit log is append-only (ADR-0020):
 * its TRUNCATE trigger is disabled and re-enabled inside the same transaction, so if anything fails nothing changes, and
 * the trigger is never left off. Needs the table owner's role.
 *
 * The kept admin is checked first (active, admin role, confirmed authenticator) and the kept tables are locked, so a
 * sign-up racing the reset cannot leave a second user behind. Table names are built inside PostgreSQL with
 * format('%I.%I'); the kept user's id is a bound parameter. No string-built SQL from TypeScript.
 */
export async function resetAllData(
  prisma: PrismaService,
  audit: AuditService,
  input: { reason: string; runBy: string; keepAdminEmail: string },
): Promise<{ tablesEmptied: number; keptAdminUserId: string }> {
  return prisma.$transaction(
    async (tx) => {
      // Stop sign-ups, role changes and MFA changes between the check below and the prune.
      await tx.$executeRaw`LOCK TABLE identity.users, identity.user_roles, identity.password_credentials, identity.mfa_factors, identity.mfa_recovery_codes IN ACCESS EXCLUSIVE MODE`;
      const found = await tx.$queryRaw<KeepCandidate[]>`
        SELECT u.id::text AS id, u.status,
               EXISTS (SELECT 1 FROM identity.user_roles r WHERE r.user_id = u.id AND r.role = 'admin') AS is_admin,
               COALESCE(f.confirmed_at IS NOT NULL, false) AS mfa_confirmed
        FROM identity.users u LEFT JOIN identity.mfa_factors f ON f.user_id = u.id
        WHERE u.email = ${input.keepAdminEmail}::citext`;
      const keep = found[0];
      if (!keep) throw new CliUsageError('--keep-admin: no user has that email. Nothing was changed.');
      if (keep.status !== 'active') throw new CliUsageError('--keep-admin: that account is not active. Nothing was changed.');
      if (!keep.is_admin) throw new CliUsageError('--keep-admin: that account does not have the admin role. Nothing was changed.');
      if (!keep.mfa_confirmed) throw new CliUsageError('--keep-admin: that admin has no confirmed authenticator, so they could not sign in afterwards. Nothing was changed.');

      const counted = await tx.$queryRaw<{ count: number }[]>`
        SELECT count(*)::int AS count FROM pg_tables
        WHERE schemaname = ANY (${[...RESET_SCHEMAS]}::text[])
          AND format('%s.%s', schemaname, tablename) <> ALL (${[...RESET_KEEP, ...RESET_KEEP_ADMIN]}::text[])`;
      const tablesEmptied = counted[0]!.count;
      await tx.$executeRaw`ALTER TABLE platform.audit_events DISABLE TRIGGER audit_events_no_truncate`;
      // Same allowlist as RESET_SCHEMAS / RESET_KEEP / RESET_KEEP_ADMIN, written out because a DO block takes no parameters. A test checks they agree.
      await tx.$executeRaw`
        DO $$
        DECLARE targets text;
        BEGIN
          SELECT string_agg(format('%I.%I', schemaname, tablename), ', ' ORDER BY schemaname, tablename) INTO targets
          FROM pg_tables
          WHERE schemaname IN ('academy', 'identity', 'platform', 'site')
            AND NOT (schemaname = 'academy' AND tablename = 'study_methods')
            AND NOT (schemaname = 'identity' AND tablename IN ('users', 'user_roles', 'password_credentials', 'mfa_factors', 'mfa_recovery_codes'));
          EXECUTE 'TRUNCATE ' || targets;
        END $$;`;
      // Explicit deletes (not reliant on ON DELETE CASCADE): children first, then users.
      await tx.$executeRaw`DELETE FROM identity.user_roles WHERE user_id <> ${keep.id}::uuid`;
      await tx.$executeRaw`DELETE FROM identity.password_credentials WHERE user_id <> ${keep.id}::uuid`;
      await tx.$executeRaw`DELETE FROM identity.mfa_factors WHERE user_id <> ${keep.id}::uuid`;
      await tx.$executeRaw`DELETE FROM identity.mfa_recovery_codes WHERE user_id <> ${keep.id}::uuid`;
      await tx.$executeRaw`DELETE FROM identity.users WHERE id <> ${keep.id}::uuid`;
      await tx.$executeRaw`ALTER TABLE platform.audit_events ENABLE TRIGGER audit_events_no_truncate`;
      await audit.record(tx, {
        actor: null,
        action: 'platform.database.reset',
        targetType: 'database',
        reason: input.reason,
        after: {
          tables_emptied: tablesEmptied,
          kept: [...RESET_KEEP],
          pruned_to_kept_admin: [...RESET_KEEP_ADMIN],
          kept_admin_user_id: keep.id,
          run_by: input.runBy,
        },
      });
      return { tablesEmptied, keptAdminUserId: keep.id };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

export const resetDatabase: CliCommand = {
  name: 'reset-database',
  summary: '[DESTRUCTIVE, one-off] Empty every table (other accounts, sessions, Academy, audit log, leads, messages) except migration-seeded reference data and ONE kept admin',
  usage: 'reset-database --confirm <database name> --reason <text> --keep-admin <email of an active admin with an authenticator>',
  async run({ app, options }) {
    const prisma = app.get(PrismaService, { strict: false });
    const confirm = requireOption({ app, options }, 'confirm');
    const reason = requireOption({ app, options }, 'reason');
    const keepAdminEmail = requireOption({ app, options }, 'keep-admin');
    // The operator must type the name of the database they are connected to, so a wrong DATABASE_URL cannot be wiped by accident.
    const name = (await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`)[0]!.name;
    if (confirm !== name) throw new CliUsageError(`--confirm must be the name of the connected database ("${name}"). Nothing was changed.`);
    const runBy = process.env.GITHUB_ACTOR ? `ci:${process.env.GITHUB_ACTOR}` : `cli:${process.env.USER ?? 'unknown'}`;
    const { tablesEmptied, keptAdminUserId } = await resetAllData(prisma, app.get(AuditService, { strict: false }), { reason, runBy, keepAdminEmail });
    console.log(`Database "${name}" reset: ${tablesEmptied} tables emptied; kept ${RESET_KEEP.join(', ')} and admin ${keptAdminUserId}. The reset is the first row of the new audit log. Sign in again with your password and authenticator.`);
  },
};
