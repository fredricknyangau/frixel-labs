import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.factory.js';
import { PrismaService } from '../../src/core/database/prisma.service.js';
import { EMAIL_PROVIDER, TELEGRAM_PROVIDER, type EmailProvider, type TelegramProvider } from '../../src/modules/platform/index.js';
import { assertIsTestDatabase } from './test-env.js';

export interface TestApp {
  app: NestExpressApplication;
  prisma: PrismaService;
}

/** Boots the real AppModule (real Postgres) with the same HTTP config as main.ts. */
export async function createTestApp(options: { emailProvider?: EmailProvider; telegramProvider?: TelegramProvider } = {}): Promise<TestApp> {
  assertIsTestDatabase(process.env.DATABASE_URL ?? '');
  // Fake providers (recording calls) replace the real ones through DI; nothing in tests reaches Gmail or Telegram.
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (options.emailProvider) builder = builder.overrideProvider(EMAIL_PROVIDER).useValue(options.emailProvider);
  if (options.telegramProvider) builder = builder.overrideProvider(TELEGRAM_PROVIDER).useValue(options.telegramProvider);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

/**
 * Empties every table in the domain schemas (and the outbox) between tests (study_methods is seeded reference data).
 *
 * Why not TRUNCATE: it creates new relation files and fsyncs for EVERY table, which cost 20+ s per call
 * on the laptop (docs/08-development/test-speed.md). Instead, probe which tables actually hold rows (one
 * round trip, no writes) and DELETE only those, in one transaction. `session_replication_role = replica`
 * (transaction-local, test database only) skips the FK and immutability triggers, so delete order does not
 * matter and append-only tables can be cleared, exactly as TRUNCATE did. The schemas have no sequences.
 * Identifiers come from the catalog and are quoted with format('%I'); no caller-supplied value is ever
 * interpolated into SQL.
 */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
    await tx.$executeRaw`
      DO $$
      DECLARE r record;
      BEGIN
        FOR r IN
          SELECT schemaname, tablename FROM pg_tables
          WHERE (schemaname IN ('identity', 'academy', 'site') OR (schemaname = 'platform' AND tablename = 'outbound_messages'))
            AND NOT (schemaname = 'academy' AND tablename = 'study_methods')
            AND (xpath('/row/c/text()', query_to_xml(
                  format('SELECT EXISTS (SELECT 1 FROM %I.%I) AS c', schemaname, tablename), false, true, '')))[1]::text::boolean
        LOOP
          EXECUTE format('DELETE FROM %I.%I', r.schemaname, r.tablename);
        END LOOP;
      END $$;`;
  });
}
