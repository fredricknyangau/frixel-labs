import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../../src/app.factory.js';
import { AppModule } from '../../src/app.module.js';
import { PrismaService } from '../../src/core/database/prisma.service.js';
import { assertIsTestDatabase, TEST_DATABASE_URL } from '../support/test-env.js';

/**
 * Regression guard for hosting on Neon: the compute suspends after idle time, and
 * any periodic health check that queries the database would keep it awake (and
 * billed). Liveness (/health) must therefore never touch the database.
 *
 * PrismaService is replaced with a stand-in whose every query entry point fails
 * and is recorded, simulating an unreachable database.
 */
describe('liveness does not touch the database', () => {
  let app: NestExpressApplication;
  const touched: string[] = [];

  beforeAll(async () => {
    assertIsTestDatabase(TEST_DATABASE_URL);
    const unreachable = new Proxy(
      {},
      {
        get: (_target, prop) => {
          if (prop === 'then') return undefined; // not a thenable
          // Nest lifecycle hooks (onModuleInit, onApplicationBootstrap, beforeApplicationShutdown, ...)
          if (typeof prop === 'string' && /^(on|before)[A-Z]/.test(prop)) return async () => undefined;
          return () => {
            touched.push(String(prop));
            throw new Error('database unreachable');
          };
        },
      },
    );
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(unreachable)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
    configureApp(app);
    await app.init();
    touched.length = 0; // ignore anything touched during boot; only requests matter
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health returns 200 while the database is unreachable, with zero DB calls', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(touched).toEqual([]);
  });

  it('control: GET /api/v1/ready does hit the database and reports it down', async () => {
    await request(app.getHttpServer()).get('/api/v1/ready').expect(503);
    expect(touched.length).toBeGreaterThan(0);
  });
});
