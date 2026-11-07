/**
 * Pure rules for the study system (doc 11). Plain TypeScript: no Nest, no Prisma,
 * and no clock (callers pass `now`), so every rule is unit-testable.
 */

// ---- Spaced review (Leitner, G5) -----------------------------------------
export const LEITNER_DAYS = [1, 3, 7, 14, 30] as const; // box 1..5
export const MAX_BOX = LEITNER_DAYS.length;
const DAY_MS = 86_400_000;

export const dueAfterBox = (box: number, now: Date): Date => new Date(now.getTime() + LEITNER_DAYS[Math.min(Math.max(box, 1), MAX_BOX) - 1]! * DAY_MS);

/** Correct review: promote one box (max 5). Miss: back to box 1. */
export function nextReview(box: number, correct: boolean, now: Date): { box: number; dueAt: Date; lastResult: 'correct' | 'missed' } {
  const next = correct ? Math.min(box + 1, MAX_BOX) : 1;
  return { box: next, dueAt: dueAfterBox(next, now), lastResult: correct ? 'correct' : 'missed' };
}

// ---- Focus blocks: the server is authoritative ---------------------------
export interface BlockTimes {
  startedAt: Date;
  plannedEndAt: Date;
  pausedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
}
export type BlockState = 'running' | 'paused' | 'completed' | 'cancelled';

export const blockState = (b: BlockTimes): BlockState => (b.cancelledAt ? 'cancelled' : b.completedAt ? 'completed' : b.pausedAt ? 'paused' : 'running');

/** Remaining milliseconds. While paused the clock is frozen at `pausedAt`. Never negative. */
export function remainingMs(b: BlockTimes, now: Date): number {
  const ref = b.pausedAt ?? now;
  return Math.max(0, b.plannedEndAt.getTime() - ref.getTime());
}

export const FOCUS_MINUTES = [12, 25, 50] as const;
export const BREAK_MINUTES = [3, 5, 10] as const;

// ---- Weeks (UTC, Monday start) and re-entry -------------------------------
export function weekStartUtc(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - dow * DAY_MS);
}

export const REENTRY_DAYS = 7;
/** "Welcome back" shows when the last activity was 7+ days ago. No streaks, no shaming. */
export const needsReentry = (lastActivity: Date | null, now: Date): boolean => lastActivity !== null && now.getTime() - lastActivity.getTime() >= REENTRY_DAYS * DAY_MS;

// ---- Outcomes aggregates (G10): small-number suppression ------------------
export const MIN_LEARNERS = 10;
export type Figure<T> = { status: 'ok'; value: T; learners: number } | { status: 'not_enough_data'; message: string };
export function figure<T>(value: T | null, learners: number): Figure<T> {
  if (learners < MIN_LEARNERS || value === null) return { status: 'not_enough_data', message: 'Not enough data yet' };
  return { status: 'ok', value, learners };
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Short display code such as "2.1" (module number . lesson number). The module number comes from a numeric
 * prefix of the module slug ("02-instructions" => 2); a module without one has no code (the UI shows no badge).
 */
export function lessonCode(moduleSlug: string, lessonIndex: number): string | null {
  const m = /^(\d{1,2})(?:-|$)/.exec(moduleSlug);
  if (!m || lessonIndex < 0) return null;
  return `${Number(m[1])}.${lessonIndex + 1}`;
}

// ---- Dashboard figures (S2) -------------------------------------------------
/** Minutes per weekday (Mon..Sun, UTC) from completed focus blocks. A block counts on the day it was completed. */
export function minutesByWeekday(blocks: { startedAt: Date; completedAt: Date; pausedTotalMs: number }[], weekStart: Date): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const b of blocks) {
    const day = Math.floor((b.completedAt.getTime() - weekStart.getTime()) / DAY_MS);
    if (day < 0 || day > 6) continue;
    const ms = Math.max(0, b.completedAt.getTime() - b.startedAt.getTime() - b.pausedTotalMs);
    out[day]! += ms / 60_000;
  }
  return out.map((m) => Math.round(m));
}

/** "Too early to call" until a method has been used in at least this many sessions. */
export const MIN_SESSIONS_TO_COMPARE = 2;
