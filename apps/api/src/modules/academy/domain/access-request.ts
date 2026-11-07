import { createHash } from 'node:crypto';

const WINDOW_MS = 30 * 86_400_000;
/** One request per email + course per 30-day bucket (ADR-0017 §5). */
export const windowBucket = (now: Date): number => Math.floor(now.getTime() / WINDOW_MS);
export const courseKey = (slug: string | undefined): string => slug?.trim().toLowerCase() ?? '';

/** Salted SHA-256 of the client IP. Used ONLY for rate limiting; never reversible by us without the salt. */
export const hashIp = (ip: string, salt: string): string => createHash('sha256').update(`${salt}|${ip}`).digest('hex');

export const IP_LIMIT = { max: 5, windowMs: 3_600_000 } as const;

/** Spreadsheet formula-injection guard for CSV exports: cells starting with = + - @ get a leading apostrophe. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const csvRow = (cells: unknown[]): string => cells.map(csvCell).join(',');
