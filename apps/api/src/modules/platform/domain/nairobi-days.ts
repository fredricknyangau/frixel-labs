/**
 * Day arithmetic for the admin home tiles. Staff think in Nairobi days (EAT, UTC+3, no daylight saving),
 * so windows are whole Nairobi days. The database groups by `to_char(ts AT TIME ZONE 'Africa/Nairobi',
 * 'YYYY-MM-DD')`; this module turns those rows into zero-filled, oldest-first series. Plain TypeScript.
 */
const EAT_OFFSET_MS = 3 * 3_600_000;
const DAY_MS = 86_400_000;

/** The UTC instant at which the Nairobi day containing `at` began (00:00 EAT). */
export function nairobiDayStart(at: Date): Date {
  const local = at.getTime() + EAT_OFFSET_MS;
  return new Date(Math.floor(local / DAY_MS) * DAY_MS - EAT_OFFSET_MS);
}

export interface WindowBounds {
  /** Start of the window before the current one. */
  priorStart: Date;
  /** Start of the current window (its first Nairobi day). */
  start: Date;
  /** Exclusive end: the start of tomorrow in Nairobi. The current window includes today. */
  end: Date;
  /** Nairobi dates (YYYY-MM-DD) from `priorStart`, oldest first: `days` prior then `days` current. */
  keys: string[];
}

export function windowBounds(now: Date, days = 7): WindowBounds {
  const end = new Date(nairobiDayStart(now).getTime() + DAY_MS);
  const start = new Date(end.getTime() - days * DAY_MS);
  const priorStart = new Date(start.getTime() - days * DAY_MS);
  const keys = Array.from({ length: days * 2 }, (_, i) => new Date(priorStart.getTime() + i * DAY_MS + EAT_OFFSET_MS).toISOString().slice(0, 10));
  return { priorStart, start, end, keys };
}

export interface DayRow {
  day: string;
  n: number;
}

/** One value per key, oldest first; days with no row are 0. Rows outside `keys` are ignored. */
export function zeroFill(rows: readonly DayRow[], keys: readonly string[]): number[] {
  const byDay = new Map(rows.map((r) => [r.day, r.n]));
  return keys.map((k) => byDay.get(k) ?? 0);
}

/** "Oldest waiting 2 days" style text; null when nothing is waiting. */
export function waitingLabel(oldest: Date | null, now: Date): string | null {
  if (!oldest) return null;
  const ms = Math.max(0, now.getTime() - oldest.getTime());
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return 'Oldest waiting under an hour';
  if (hours < 48) return `Oldest waiting ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.floor(hours / 24);
  return `Oldest waiting ${days} days`;
}
