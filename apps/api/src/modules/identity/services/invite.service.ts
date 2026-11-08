import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { Role } from '../domain/roles.js';
import { generateToken, hashToken, normaliseEmail } from '../domain/token.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { UserRepository } from '../repositories/user.repository.js';

export const INVITE_TTL_HOURS = 72;

/** Operator-facing identity admin (used by the CLI only; no HTTP endpoint exists). */
@Injectable()
export class InviteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invites: InviteRepository,
    private readonly users: UserRepository,
  ) {}

  /**
   * Returns the RAW token exactly once; only its hash is stored.
   * `db`: pass a transaction client to join the caller's transaction (admin console); omit it and
   * this opens its own (the CLI, unchanged behaviour).
   */
  async create(input: { email: string; role: Role; createdBy: string }, now = new Date(), db?: DbClient) {
    const email = normaliseEmail(input.email);
    if (await this.users.findByEmailWithCredential(email)) {
      throw AppError.conflict('A user with this e-mail already exists');
    }
    const token = generateToken();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_HOURS * 3_600_000);

    // Revoke older open invites and create the new one together, so the
    // "one open invite per e-mail" partial unique index is never violated.
    let id = '';
    const write = async (tx: DbClient) => {
      await this.invites.revokeOpenForEmail(email, now, tx);
      const row = await this.invites.create({ tokenHash: hashToken(token), email, role: input.role, createdBy: input.createdBy, expiresAt }, tx);
      id = row.id;
    };
    if (db) await write(db);
    else await this.prisma.$transaction(write);
    return { id, token, email, role: input.role, expiresAt };
  }

  async listUsers() {
    const users = await this.users.list();
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      status: u.status,
      roles: u.roles.map((r) => r.role),
      createdAt: u.createdAt,
    }));
  }

  async findUserIdByEmail(email: string): Promise<string | null> {
    const user = await this.users.findByEmailWithCredential(normaliseEmail(email));
    return user?.id ?? null;
  }
}
