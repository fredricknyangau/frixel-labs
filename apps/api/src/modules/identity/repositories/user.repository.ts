import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

/**
 * Repository = the ONLY class that knows how users are stored (infrastructure
 * layer). Services ask it questions in domain terms.
 */
@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByIdWithCredential(id: string, db: DbClient = this.prisma) {
    return db.user.findUnique({ where: { id }, include: { credential: true, roles: true } });
  }

  findByEmailWithCredential(email: string, db: DbClient = this.prisma) {
    // email is citext: this lookup is case-insensitive in the database.
    return db.user.findUnique({ where: { email }, include: { credential: true, roles: true } });
  }

  findSummaryById(id: string, db: DbClient = this.prisma) {
    return db.user.findUnique({ where: { id }, include: { roles: true } });
  }

  /** One nested write creates the user, credential and role atomically. */
  createWithCredential(
    data: { email: string; displayName: string; passwordHash: string; role: string },
    db: DbClient = this.prisma,
  ) {
    return db.user.create({
      data: {
        email: data.email,
        displayName: data.displayName,
        credential: { create: { passwordHash: data.passwordHash } },
        roles: { create: { role: data.role } },
      },
      include: { roles: true },
    });
  }

  list(db: DbClient = this.prisma) {
    return db.user.findMany({ orderBy: { createdAt: 'asc' }, include: { roles: true } });
  }
}
