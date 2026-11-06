import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.factory.js';
import { PrismaService } from '../../src/core/database/prisma.service.js';
import { assertIsTestDatabase, TEST_DATABASE_URL } from './test-env.js';

export interface TestApp {
  app: NestExpressApplication;
  prisma: PrismaService;
}

/** Boots the real AppModule (real Postgres) with the same HTTP config as main.ts. */
export async function createTestApp(): Promise<TestApp> {
  assertIsTestDatabase(TEST_DATABASE_URL);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

/**
 * Empties every table in the domain schemas between tests.
 * The identifiers come from the catalog and are quoted with format('%I'); no
 * caller-supplied value is ever interpolated into SQL.
 */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRaw`
    DO $$
    DECLARE tables text;
    BEGIN
      SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO tables
      FROM pg_tables WHERE schemaname IN ('identity', 'academy')
        AND NOT (schemaname = 'academy' AND tablename = 'study_methods'); -- seeded reference data
      IF tables IS NOT NULL THEN
        EXECUTE 'TRUNCATE ' || tables || ' RESTART IDENTITY CASCADE';
      END IF;
    END $$;`;
}
