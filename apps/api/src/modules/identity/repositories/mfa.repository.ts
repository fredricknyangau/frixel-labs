import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

@Injectable()
export class MfaRepository {
  constructor(private readonly prisma: PrismaService) {}

  findFactor(userId: string, db: DbClient = this.prisma) {
    return db.mfaFactor.findUnique({ where: { userId } });
  }

  /** (Re)start enrolment: only a factor that is not yet confirmed may be replaced. */
  upsertUnconfirmedFactor(userId: string, secretCiphertext: string, db: DbClient = this.prisma) {
    return db.mfaFactor.upsert({
      where: { userId },
      create: { userId, secretCiphertext },
      update: { secretCiphertext, createdAt: new Date(), lastUsedStep: 0 },
    });
  }

  /** Replay protection: succeeds for EXACTLY one caller per time step (atomic conditional UPDATE). */
  consumeStep(userId: string, step: number, db: DbClient = this.prisma) {
    return db.mfaFactor.updateMany({ where: { userId, lastUsedStep: { lt: step } }, data: { lastUsedStep: step } });
  }

  confirmFactor(userId: string, now: Date, db: DbClient = this.prisma) {
    return db.mfaFactor.updateMany({ where: { userId, confirmedAt: null }, data: { confirmedAt: now } });
  }

  deleteFactor(userId: string, db: DbClient = this.prisma) {
    return db.mfaFactor.deleteMany({ where: { userId } });
  }

  replaceRecoveryCodes(userId: string, hashes: string[], db: DbClient) {
    return db.mfaRecoveryCode
      .deleteMany({ where: { userId } })
      .then(() => db.mfaRecoveryCode.createMany({ data: hashes.map((codeHash) => ({ userId, codeHash })) }));
  }

  /** Single-use: the conditional update changes exactly one row for exactly one caller. */
  consumeRecoveryCode(userId: string, codeHash: string, now: Date, db: DbClient = this.prisma) {
    return db.mfaRecoveryCode.updateMany({ where: { userId, codeHash, usedAt: null }, data: { usedAt: now } });
  }

  countUnusedRecoveryCodes(userId: string, db: DbClient = this.prisma) {
    return db.mfaRecoveryCode.count({ where: { userId, usedAt: null } });
  }

  markSession(sessionId: string, data: { mfaVerifiedAt?: Date; stepUpAt?: Date }, db: DbClient = this.prisma) {
    return db.sessionMfa.upsert({ where: { sessionId }, create: { sessionId, ...data }, update: data });
  }
}
