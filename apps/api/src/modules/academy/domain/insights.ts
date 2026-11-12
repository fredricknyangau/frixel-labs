/** Pure rules for the learning-signals page (ADR-0022, ADR-0017). No Nest, no Prisma. */
import { nairobiDayStart } from '../../platform/index.js';

const DAY_MS = 86_400_000;
const EAT_OFFSET_MS = 3 * 3_600_000;
export const MAX_WINDOW_DAYS = 366;
export const DEFAULT_WINDOW_DAYS = 30;

const isoDay = (d: Date) => new Date(d.getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10);

export interface InsightWindow {
  /** Nairobi dates, inclusive. */
  from: string;
  to: string;
}

/** Default: the last 30 Nairobi days including today. Returns null for a malformed or inverted or oversized window. */
export function resolveWindow(from: string | undefined, to: string | undefined, now: Date): InsightWindow | null {
  const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
  const toDay = to ?? isoDay(nairobiDayStart(now));
  if (!valid(toDay)) return null;
  const fromDay = from ?? isoDay(new Date(Date.parse(`${toDay}T00:00:00Z`) - (DEFAULT_WINDOW_DAYS - 1) * DAY_MS));
  if (!valid(fromDay)) return null;
  const days = (Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS + 1;
  if (days < 1 || days > MAX_WINDOW_DAYS) return null;
  return { from: fromDay, to: toDay };
}

/** completed / started, 0..1; null when nobody started (never a divide-by-zero 0%). */
export function rate(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 1000) / 1000 : null;
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

/** Question prompts are stored as rendered HTML. Staff see plain text, at most `max` characters. */
export function excerpt(html: string, max = 140): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
