export { hashIp, windowBucket } from '../../../core/privacy/ip-hash.js';

export const courseKey = (slug: string | undefined): string => slug?.trim().toLowerCase() ?? '';

export const IP_LIMIT = { max: 5, windowMs: 3_600_000 } as const;

/** Spreadsheet formula-injection guard for CSV exports: cells starting with = + - @ get a leading apostrophe. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const csvRow = (cells: unknown[]): string => cells.map(csvCell).join(',');
