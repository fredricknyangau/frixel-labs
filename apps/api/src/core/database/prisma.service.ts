import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { AppConfig } from '../config/app-config.js';

/**
 * The single Prisma client for the whole process.
 *
 * - Extending PrismaClient makes this class BOTH an injectable service and the
 *   client itself, so repositories call `this.prisma.user.findUnique(...)`.
 * - Prisma 7 requires a driver adapter; `@prisma/adapter-pg` uses node-postgres
 *   (`pg`) and manages the connection pool.
 * - Lifecycle hooks: Nest calls onModuleInit at startup and onModuleDestroy on
 *   shutdown (main.ts enables shutdown hooks), so connections are closed
 *   gracefully on SIGTERM instead of being dropped.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    super({ adapter: new PrismaPg({ connectionString: config.databaseUrl }) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
