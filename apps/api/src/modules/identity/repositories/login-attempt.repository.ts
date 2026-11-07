import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import type { AttemptRecord } from '../domain/lockout.js';

@Injectable()
export class LoginAttemptRepository {
  constructor(private readonly prisma: PrismaService) {}

  record(data: { accountKey: string; ip: string; succeeded: boolean }) {
    return this.prisma.loginAttempt.create({ data });
  }

  /** Newest first, bounded: lockout only needs the most recent streak. */
  async recentForAccount(accountKey: string, since: Date): Promise<AttemptRecord[]> {
    const rows = await this.prisma.loginAttempt.findMany({
      where: { accountKey, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => ({ succeeded: r.succeeded, at: r.createdAt }));
  }

  async recentForIp(ip: string, since: Date): Promise<AttemptRecord[]> {
    const rows = await this.prisma.loginAttempt.findMany({
      where: { ip, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => ({ succeeded: r.succeeded, at: r.createdAt }));
  }
}
