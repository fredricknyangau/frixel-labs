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

  /** Learner invites accepted per Nairobi day over [from, to). Parameterised; `day` is YYYY-MM-DD. */
  acceptedPerDay(from: Date, to: Date) {
    return this.prisma.$queryRaw<{ day: string; n: number }[]>`
      SELECT to_char(used_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS day, count(*)::int AS n
        FROM identity.invites
       WHERE role = 'learner' AND used_at >= ${from}::timestamptz AND used_at < ${to}::timestamptz
       GROUP BY 1`;
  }

  /** Window totals for learner invites: accepted now / before, and created now. `split` divides the two windows. */
  async windowTotals(priorStart: Date, split: Date, end: Date) {
    const [row] = await this.prisma.$queryRaw<{ accepted_cur: number; accepted_prior: number; created_cur: number }[]>`
      SELECT (count(*) FILTER (WHERE used_at >= ${split}::timestamptz AND used_at < ${end}::timestamptz))::int AS accepted_cur,
             (count(*) FILTER (WHERE used_at >= ${priorStart}::timestamptz AND used_at < ${split}::timestamptz))::int AS accepted_prior,
             (count(*) FILTER (WHERE created_at >= ${split}::timestamptz AND created_at < ${end}::timestamptz))::int AS created_cur
        FROM identity.invites
       WHERE role = 'learner' AND (created_at >= ${priorStart}::timestamptz OR used_at >= ${priorStart}::timestamptz)`;
    return { acceptedCur: row?.accepted_cur ?? 0, acceptedPrior: row?.accepted_prior ?? 0, createdCur: row?.created_cur ?? 0 };
  }
}
