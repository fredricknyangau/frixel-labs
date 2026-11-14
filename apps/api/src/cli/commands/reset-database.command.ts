import { PrismaService } from '../../core/database/prisma.service.js';
import { AuditService } from '../../modules/platform/index.js';
import { CliUsageError, requireOption, type CliCommand } from '../types.js';

/** Schemas whose data is wiped. Prisma's own migration table lives outside them and is never touched. */
export const RESET_SCHEMAS = ['academy', 'identity', 'platform', 'site'] as const;
/** Reference data seeded by migrations (nothing re-creates it), so a reset keeps it. */
export const RESET_KEEP = ['academy.study_methods'] as const;

/**
 * Empty every table in RESET_SCHEMAS except RESET_KEEP, in ONE transaction, then record the reset as the first row of
 * the new audit log. The audit log is append-only (ADR-0020): its TRUNCATE trigger is disabled and re-enabled inside the
 * same transaction, so if anything fails nothing changes, and the trigger is never left off. Needs the table owner's role.
 * The table list is built inside PostgreSQL with format('%I.%I') (no string-built SQL from TypeScript).
 */
export async function resetAllData(prisma: PrismaService, audit: AuditService, input: { reason: string; runBy: string }): Promise<number> {
  return prisma.$transaction(
    async (tx) => {
      const counted = await tx.$queryRaw<{ count: number }[]>`
        SELECT count(*)::int AS count FROM pg_tables
        WHERE schemaname = ANY (${[...RESET_SCHEMAS]}::text[]) AND format('%s.%s', schemaname, tablename) <> ALL (${[...RESET_KEEP]}::text[])`;
      const count = counted[0]!.count;
      await tx.$executeRaw`ALTER TABLE platform.audit_events DISABLE TRIGGER audit_events_no_truncate`;
      // Same allowlist as RESET_SCHEMAS / RESET_KEEP, written out because a DO block takes no parameters. A test checks they agree.
      await tx.$executeRaw`
        DO $$
        DECLARE targets text;
        BEGIN
          SELECT string_agg(format('%I.%I', schemaname, tablename), ', ' ORDER BY schemaname, tablename) INTO targets
          FROM pg_tables
          WHERE schemaname IN ('academy', 'identity', 'platform', 'site')
            AND NOT (schemaname = 'academy' AND tablename = 'study_methods');
          EXECUTE 'TRUNCATE ' || targets;
        END $$;`;
      await tx.$executeRaw`ALTER TABLE platform.audit_events ENABLE TRIGGER audit_events_no_truncate`;
      await audit.record(tx, {
        actor: null,
        action: 'platform.database.reset',
        targetType: 'database',
        reason: input.reason,
        after: { tables_emptied: count, kept: [...RESET_KEEP], run_by: input.runBy },
      });
      return count;
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

export const resetDatabase: CliCommand = {
  name: 'reset-database',
  summary: '[DESTRUCTIVE, one-off] Empty every table (accounts, Academy, audit log, leads, messages) except migration-seeded reference data',
  usage: 'reset-database --confirm <database name> --reason <text>',
  async run({ app, options }) {
    const prisma = app.get(PrismaService, { strict: false });
    const confirm = requireOption({ app, options }, 'confirm');
    const reason = requireOption({ app, options }, 'reason');
    // The operator must type the name of the database they are connected to, so a wrong DATABASE_URL cannot be wiped by accident.
    const name = (await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`)[0]!.name;
    if (confirm !== name) throw new CliUsageError(`--confirm must be the name of the connected database ("${name}"). Nothing was changed.`);
    const runBy = process.env.GITHUB_ACTOR ? `ci:${process.env.GITHUB_ACTOR}` : `cli:${process.env.USER ?? 'unknown'}`;
    const count = await resetAllData(prisma, app.get(AuditService, { strict: false }), { reason, runBy });
    console.log(`Database "${name}" reset: ${count} tables emptied; kept ${RESET_KEEP.join(', ')}. The reset is the first row of the new audit log.`);
  },
};
