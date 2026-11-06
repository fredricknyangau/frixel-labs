import { Controller, Get, Injectable } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HealthIndicatorService } from '@nestjs/terminus';
import { PrismaService } from '../database/prisma.service.js';

/** A Terminus "health indicator": asks one dependency whether it is alive. */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly prisma: PrismaService,
    private readonly indicator: HealthIndicatorService,
  ) {}

  async isHealthy(key: string) {
    const session = this.indicator.check(key);
    try {
      // The cheapest possible round trip proves the pool can reach Postgres.
      await this.prisma.$queryRaw`SELECT 1`;
      return session.up();
    } catch {
      // Do not echo the driver error: it can contain host names and credentials.
      return session.down('database unreachable');
    }
  }
}

/**
 * Two probes with different meanings (docs 11 §6):
 *  - liveness  GET /api/v1/health : "the process is up". Never touches the DB,
 *    so a database outage does not make an orchestrator restart a healthy API.
 *  - readiness GET /api/v1/ready  : "I can serve traffic" (database reachable).
 */
@Controller({ version: '1' })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get('health')
  @HealthCheck()
  liveness() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  readiness() {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
