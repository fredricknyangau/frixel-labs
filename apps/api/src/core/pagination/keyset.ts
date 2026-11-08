import { AppError } from '../errors/app-error.js';

/**
 * Keyset pagination on (created_at DESC, id DESC). The cursor carries the timestamp as
 * MICROSECOND text straight from Postgres: a JS Date would truncate to milliseconds and skip or
 * repeat rows that share a millisecond. Select it with:
 *   to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
 */
export interface KeysetCursor {
  t: string;
  id: string;
}

const TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function encodeCursor(t: string, id: string): string {
  return Buffer.from(JSON.stringify({ t, id })).toString('base64url');
}

export function decodeCursor(cursor: string): KeysetCursor {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { t?: unknown; id?: unknown };
    if (typeof parsed.t === 'string' && TS.test(parsed.t) && typeof parsed.id === 'string' && UUID.test(parsed.id)) {
      return { t: parsed.t, id: parsed.id };
    }
  } catch {
    /* fall through */
  }
  throw AppError.validation('Invalid cursor', { cursor: ['invalid'] });
}

export function clampLimit(limit: number | undefined, fallback = 50, max = 200): number {
  return Math.min(Math.max(limit ?? fallback, 1), max);
}
