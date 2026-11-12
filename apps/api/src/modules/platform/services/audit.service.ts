import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { ACTION_PATTERN, redact } from '../domain/redact.js';

export interface AuditEventInput {
  /** Null for system actions (for example the automatic grant on invite acceptance). */
  actor: { userId: string; role?: string; sessionId?: string } | null;
  /** `domain.entity.verb`, for example `academy.request.approved`. */
  action: string;
  targetType: string;
  targetId?: string;
  /** Build these from explicit per-action field lists, never `entity as json`. Redacted again here. */
  before?: unknown;
  after?: unknown;
  /** The reason the admin typed. Required when `reasonRequired` is true (destructive actions). */
  reason?: string;
  reasonRequired?: boolean;
  requestId?: string;
  ip?: string;
}

export interface AuditEventRecord {
  id: string;
  createdAt: string;
  actorUserId: string | null;
  actorRole: string | null;
  sessionId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  requestId: string | null;
  ip: string | null;
}

export interface AuditListQuery {
  actorUserId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  cursor?: string;
}

export const AUDIT_DEFAULT_LIMIT = 50;
export const AUDIT_MAX_LIMIT = 200;

interface Row extends Omit<AuditEventRecord, 'createdAt'> {
  created_at_iso: string;
}

/**
 * Platform audit log (ADR-0020). `record` REQUIRES the caller's transaction
 * client, so the change and its audit row commit or roll back together.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(tx: DbClient, input: AuditEventInput): Promise<void> {
    if (!ACTION_PATTERN.test(input.action)) throw new Error(`invalid audit action "${input.action}"`);
    const reason = input.reason?.trim() || undefined;
    if (input.reasonRequired && !reason) throw AppError.validation('A reason is required', { reason: ['required'] });
    await tx.auditEvent.create({
      data: {
        actorUserId: input.actor?.userId ?? null,
        actorRole: input.actor?.role ?? null,
        sessionId: input.actor?.sessionId ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        before: input.before === undefined ? Prisma.DbNull : (redact(input.before) as Prisma.InputJsonValue),
        after: input.after === undefined ? Prisma.DbNull : (redact(input.after) as Prisma.InputJsonValue),
        reason: reason ?? null,
        requestId: input.requestId ?? null,
        ip: input.ip ?? null,
      },
    });
  }

  /**
   * Newest first, keyset pagination on (created_at DESC, id DESC). The cursor carries
   * the timestamp as MICROSECOND text from the database: a JS Date would truncate to
   * milliseconds and skip or repeat rows that share a millisecond.
   */
  async list(query: AuditListQuery): Promise<{ items: AuditEventRecord[]; nextCursor: string | null }> {
    const limit = Math.min(Math.max(query.limit ?? AUDIT_DEFAULT_LIMIT, 1), AUDIT_MAX_LIMIT);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions: Prisma.Sql[] = [];
    if (query.actorUserId) conditions.push(Prisma.sql`actor_user_id = ${query.actorUserId}::uuid`);
    if (query.action) conditions.push(Prisma.sql`action = ${query.action}`);
    if (query.targetType) conditions.push(Prisma.sql`target_type = ${query.targetType}`);
    if (query.targetId) conditions.push(Prisma.sql`target_id = ${query.targetId}`);
    if (query.from) conditions.push(Prisma.sql`created_at >= ${query.from}`);
    if (query.to) conditions.push(Prisma.sql`created_at < ${query.to}`);
    if (cursor) conditions.push(Prisma.sql`(created_at, id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;

    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT id::text, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_iso,
             actor_user_id::text AS "actorUserId", actor_role AS "actorRole", session_id::text AS "sessionId",
             action, target_type AS "targetType", target_id AS "targetId", "before", "after", reason,
             request_id AS "requestId", host(ip) AS ip
      FROM platform.audit_events
      ${where}
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit + 1}`;

    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(({ created_at_iso, ...rest }) => ({ ...rest, createdAt: created_at_iso })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }
}

function encodeCursor(t: string, id: string): string {
  return Buffer.from(JSON.stringify({ t, id })).toString('base64url');
}

function decodeCursor(cursor: string): { t: string; id: string } {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { t?: unknown; id?: unknown };
    if (
      typeof parsed.t === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(parsed.t) &&
      typeof parsed.id === 'string' &&
      /^[0-9a-f-]{36}$/.test(parsed.id)
    ) {
      return { t: parsed.t, id: parsed.id };
    }
  } catch {
    /* fall through */
  }
  throw AppError.validation('Invalid cursor', { cursor: ['invalid'] });
}
