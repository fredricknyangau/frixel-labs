import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

@Injectable()
export class InviteRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically consume an invite. This single conditional UPDATE is what makes
   * invites single-use: in Postgres, two concurrent UPDATEs of one row are
   * serialised, and the loser re-checks `used_at IS NULL` after the winner
   * commits and matches ZERO rows. Callers MUST check `count === 1`.
   */
  consume(tokenHash: string, now: Date, db: DbClient = this.prisma) {
    return db.invite.updateMany({
      where: { tokenHash, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
  }

  findByTokenHash(tokenHash: string, db: DbClient = this.prisma) {
    return db.invite.findUnique({ where: { tokenHash } });
  }

  markUsedBy(id: string, userId: string, db: DbClient = this.prisma) {
    return db.invite.update({ where: { id }, data: { usedByUserId: userId } });
  }

  /** Revoke earlier open invites for the same e-mail (the partial unique index allows only one). */
  revokeOpenForEmail(email: string, now: Date, db: DbClient = this.prisma) {
    return db.invite.updateMany({
      where: { email, usedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  findById(id: string, db: DbClient = this.prisma) {
    return db.invite.findUnique({ where: { id } });
  }

  /** Newest first. The raw token is never stored; the hash is never returned to callers (see InviteAdminService). */
  list(db: DbClient = this.prisma) {
    return db.invite.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 500 });
  }

  /** Revoke ONE open invite. Callers MUST check `count === 1` (already used / revoked => 0). */
  revokeById(id: string, now: Date, db: DbClient = this.prisma) {
    return db.invite.updateMany({ where: { id, usedAt: null, revokedAt: null }, data: { revokedAt: now } });
  }

  countOpenExpiringBetween(from: Date, to: Date, db: DbClient = this.prisma) {
    return db.invite.count({ where: { usedAt: null, revokedAt: null, expiresAt: { gt: from, lte: to } } });
  }

  findOpenByEmail(email: string, now: Date, db: DbClient = this.prisma) {
    return db.invite.findFirst({ where: { email, usedAt: null, revokedAt: null, expiresAt: { gt: now } } });
  }

  create(
    data: { tokenHash: string; email: string; role: string; createdBy: string; expiresAt: Date },
    db: DbClient = this.prisma,
  ) {
    return db.invite.create({ data });
  }
}
