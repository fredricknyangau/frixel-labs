import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { likePrefix } from '../../../core/search/like-prefix.js';
import { clampLimit, decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { isRole, type Role } from '../domain/roles.js';
import { UserRepository } from '../repositories/user.repository.js';
import type { DbClient } from '../../../core/database/db-client.js';
import type { AuthenticatedUser, UserSummary } from '../types.js';
import { SessionService } from './session.service.js';

/**
 * IDENTITY'S PUBLIC INTERFACE for other modules (exported from IdentityModule).
 *
 * Academy asks Identity questions through this class and never touches
 * Identity's tables, repositories or DTOs (ADR-0011). Keeping it tiny keeps the
 * boundary honest:
 *  - getUserSummary: who is this user id?
 *  - authenticate:   what does this session cookie mean? (used by SessionGuard)
 */
@Injectable()
export class IdentityService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    const user = await this.users.findSummaryById(userId);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles.map((r) => r.role).filter((r): r is Role => isRole(r)),
    };
  }

  authenticate(rawSessionToken: string): Promise<AuthenticatedUser | null> {
    return this.sessions.authenticate(rawSessionToken);
  }

  /** One account for the console (identity data only). Null if it does not exist. */
  async getAccount(id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, include: { roles: true } });
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      status: u.status,
      createdAt: u.createdAt.toISOString(),
      roles: u.roles.map((r) => r.role).filter((r): r is Role => isRole(r)),
    };
  }

  /** Identity view of many users at once (display names for audit and submission lists). Unknown ids are omitted. */
  async getUserSummaries(ids: string[]): Promise<Map<string, UserSummary>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, include: { roles: true } });
    return new Map(
      users.map((u) => [u.id, { id: u.id, email: u.email, displayName: u.displayName, roles: u.roles.map((r) => r.role).filter((r): r is Role => isRole(r)) }]),
    );
  }

  /** Learners whose name or email starts with the prefix (command palette). Uses the lower() prefix indexes. */
  async searchLearners(search: string, limit: number): Promise<{ id: string; email: string; displayName: string }[]> {
    const prefix = likePrefix(search);
    if (!prefix) return [];
    return this.prisma.$queryRaw<{ id: string; email: string; displayName: string }[]>`
      SELECT u.id::text AS id, u.email::text AS email, u.display_name AS "displayName"
      FROM identity.users u
      WHERE (lower(u.display_name) LIKE ${prefix} OR lower(u.email::text) LIKE ${prefix})
        AND EXISTS (SELECT 1 FROM identity.user_roles r WHERE r.user_id = u.id AND r.role = 'learner')
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT ${limit}`;
  }

  /**
   * Accounts for the console, newest first (keyset on created_at DESC, id DESC). `kind` selects learners
   * or staff. Identity data only: email, name, status, roles. Search is a case-insensitive substring match
   * on email or name, with LIKE wildcards escaped.
   */
  async listAccounts(query: { kind: 'learners' | 'staff'; search?: string; status?: 'active' | 'disabled'; limit?: number; cursor?: string }) {
    const limit = clampLimit(query.limit, 25, 100);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const roleFilter = query.kind === 'learners' ? Prisma.sql`r.role = 'learner'` : Prisma.sql`r.role IN ('instructor', 'admin')`;
    const conditions: Prisma.Sql[] = [Prisma.sql`EXISTS (SELECT 1 FROM identity.user_roles r WHERE r.user_id = u.id AND ${roleFilter})`];
    if (query.status) conditions.push(Prisma.sql`u.status = ${query.status}`);
    if (query.search?.trim()) {
      const like = `%${query.search.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      conditions.push(Prisma.sql`(u.email::text ILIKE ${like} OR u.display_name ILIKE ${like})`);
    }
    if (cursor) conditions.push(Prisma.sql`(u.created_at, u.id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const rows = await this.prisma.$queryRaw<
      { id: string; email: string; displayName: string; status: string; roles: string[]; created_at_iso: string }[]
    >`
      SELECT u.id::text AS id, u.email::text AS email, u.display_name AS "displayName", u.status,
             ARRAY(SELECT role FROM identity.user_roles WHERE user_id = u.id ORDER BY role) AS roles,
             to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_iso
      FROM identity.users u
      WHERE ${Prisma.join(conditions, ' AND ')}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT ${limit + 1}`;
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(({ created_at_iso, roles, ...rest }) => ({ ...rest, roles: roles.filter((r): r is Role => isRole(r)), createdAt: created_at_iso })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }

  /**
   * Every account, any role (admin People page, ADR-0022). Keyset on (created_at, id), newest first. `search` is a
   * case-insensitive PREFIX of the name or email and uses the lower() prefix indexes.
   */
  async listPeople(query: { search?: string; role?: Role; status?: 'active' | 'disabled'; limit?: number; cursor?: string }) {
    const limit = clampLimit(query.limit, 25, 100);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions: Prisma.Sql[] = [];
    if (query.role) conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM identity.user_roles r WHERE r.user_id = u.id AND r.role = ${query.role})`);
    if (query.status) conditions.push(Prisma.sql`u.status = ${query.status}`);
    const prefix = likePrefix(query.search);
    if (prefix) conditions.push(Prisma.sql`(lower(u.display_name) LIKE ${prefix} OR lower(u.email::text) LIKE ${prefix})`);
    if (cursor) conditions.push(Prisma.sql`(u.created_at, u.id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<{ id: string; email: string; displayName: string; status: string; roles: string[]; created_at_iso: string }[]>`
      SELECT u.id::text AS id, u.email::text AS email, u.display_name AS "displayName", u.status,
             ARRAY(SELECT role FROM identity.user_roles WHERE user_id = u.id ORDER BY role) AS roles,
             to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_iso
      FROM identity.users u
      ${where}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT ${limit + 1}`;
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(({ created_at_iso, roles, ...rest }) => ({ ...rest, roles: roles.filter((r): r is Role => isRole(r)), createdAt: created_at_iso })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }

  /** Invites addressed to this person's email or accepted by this account. Counts only. */
  async countInvitesFor(userId: string, email: string): Promise<number> {
    return this.prisma.invite.count({ where: { OR: [{ email }, { usedByUserId: userId }] } });
  }

  /**
   * The identity part of a data-access export: profile, roles and invites (no tokens, no token hashes, no issuer).
   * Never credentials, MFA material or session tokens.
   */
  async exportAccount(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, include: { roles: true } });
    if (!u) return null;
    const invites = await this.prisma.invite.findMany({ where: { OR: [{ email: u.email }, { usedByUserId: userId }] }, orderBy: { createdAt: 'asc' } });
    return {
      profile: { id: u.id, email: u.email, display_name: u.displayName, status: u.status, created_at: u.createdAt.toISOString() },
      roles: u.roles.map((r) => ({ role: r.role, granted_at: r.grantedAt.toISOString() })),
      invites: invites.map((i) => ({ id: i.id, role: i.role, created_at: i.createdAt.toISOString(), expires_at: i.expiresAt.toISOString(), used_at: i.usedAt?.toISOString() ?? null, revoked_at: i.revokedAt?.toISOString() ?? null })),
    };
  }

  /**
   * The identity half of an erasure (ADR-0022). Runs in the CALLER's transaction so the Academy deletions, this and the
   * audit row commit together: revokes every session, deletes the password credential, the authenticator factor and the
   * recovery codes, overwrites the address on the user and on their invites, anonymises the account and disables it.
   * The caller has already refused staff accounts.
   */
  async eraseAccount(tx: DbClient, userId: string): Promise<{ sessionsRevoked: number; invitesAnonymised: number }> {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) throw new Error('eraseAccount: no such user');
    const placeholder = `erased+${userId}@invalid`;
    const sessions = await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.passwordCredential.deleteMany({ where: { userId } });
    await tx.mfaFactor.deleteMany({ where: { userId } });
    await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
    const invites = await tx.invite.updateMany({ where: { OR: [{ email: user.email }, { usedByUserId: userId }] }, data: { email: placeholder } });
    await tx.user.update({ where: { id: userId }, data: { email: placeholder, displayName: 'Erased learner', status: 'disabled' } });
    return { sessionsRevoked: sessions.count, invitesAnonymised: invites.count };
  }
}
