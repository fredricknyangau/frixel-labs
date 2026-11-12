import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { likePrefix } from '../../../core/search/like-prefix.js';
import { clampLimit, decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { isRole, type Role } from '../domain/roles.js';
import { UserRepository } from '../repositories/user.repository.js';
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
}
