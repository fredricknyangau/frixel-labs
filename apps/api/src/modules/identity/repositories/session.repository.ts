import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(
    data: { userId: string; tokenHash: string; expiresAt: Date; absoluteExpiresAt: Date },
    db: DbClient = this.prisma,
  ) {
    return db.session.create({ data });
  }

  findByTokenHash(tokenHash: string, db: DbClient = this.prisma) {
    return db.session.findUnique({
      where: { tokenHash },
      include: { user: { include: { roles: true } }, mfa: true },
    });
  }

  touch(id: string, data: { lastSeenAt: Date; expiresAt: Date }, db: DbClient = this.prisma) {
    return db.session.update({ where: { id }, data });
  }

  /** Idempotent: revoking an already-revoked or missing session changes nothing. */
  revokeByTokenHash(tokenHash: string, now: Date, db: DbClient = this.prisma) {
    return db.session.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: now } });
  }

  revokeAllForUser(userId: string, now: Date, db: DbClient = this.prisma) {
    return db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  }

  /** Every live session of the user except one. Idempotent. Returns how many were revoked. */
  revokeOthers(userId: string, keepSessionId: string, now: Date, db: DbClient = this.prisma) {
    return db.session.updateMany({ where: { userId, id: { not: keepSessionId }, revokedAt: null }, data: { revokedAt: now } });
  }

  /** Sessions that are neither revoked nor expired (sliding and absolute). Newest activity first. */
  listLive(userId: string, now: Date, db: DbClient = this.prisma) {
    return db.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } },
      orderBy: [{ lastSeenAt: 'desc' }, { id: 'desc' }],
      select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true },
    });
  }
}
