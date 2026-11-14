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

// ---- Lengths (ADR-0024): bounded ranges, plus one-tap presets for the UI ----
export const FOCUS_RANGE = { min: 5, max: 120 } as const;
export const BREAK_RANGE = { min: 1, max: 30 } as const;
export const SESSION_RANGE = { min: 5, max: 240 } as const;
export const WEEKLY_TARGET_RANGE = { min: 1, max: 28 } as const;
export const FOCUS_PRESETS = [12, 25, 50] as const;
export const BREAK_PRESETS = [3, 5, 10] as const;
export const SESSION_PRESETS = [25, 50, 75] as const;

export const inRange = (n: number, r: { min: number; max: number }): boolean => Number.isInteger(n) && n >= r.min && n <= r.max;
export const rangeMessage = (r: { min: number; max: number }): string => `must be between ${r.min} and ${r.max}`;

/** The range a block of this kind must sit in. */
export const blockRange = (kind: 'focus' | 'break') => (kind === 'focus' ? FOCUS_RANGE : BREAK_RANGE);

export const MIN_COUNTED_MS = 60_000;

/**
 * The Focus step can be completed (the "check me" action unlocks) once the session has at least one completed focus block
 * (finish-early included). The single rule behind both `completeStep('focus')` and the `unlocked` field of the session view,
 * so the screen never shows an unlock the server would refuse, or the reverse.
 */
export const focusStepUnlocked = (completedFocusBlocks: number): boolean => completedFocusBlocks > 0;
export type FinishDecision =
  | { kind: 'noop' }
  | { kind: 'completed'; completedAt: Date }
  | { kind: 'cancelled'; cancelledAt: Date };

/**
 * "I'm done" (ADR-0024). A running block ends now (never later than its planned end, so a forgotten block does not
 * count extra time); a paused block ends at `pausedAt`, and the time paused afterwards does not count. The counted time is
 * `completedAt - startedAt - pausedTotalMs`, the same formula the recap uses. Under one minute is cancelled. An already
 * completed or cancelled block is a no-op, which makes a retry or a double tap harmless.
 */
export function finishDecision(b: BlockTimes & { pausedTotalMs: number }, now: Date): FinishDecision {
  if (b.completedAt || b.cancelledAt) return { kind: 'noop' };
  const end = b.pausedAt ?? new Date(Math.min(now.getTime(), b.plannedEndAt.getTime()));
  const focused = end.getTime() - b.startedAt.getTime() - b.pausedTotalMs;
  if (focused < MIN_COUNTED_MS) return { kind: 'cancelled', cancelledAt: now };
  return { kind: 'completed', completedAt: end };
}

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
 * Short display code such as "02.1" (module number . lesson number). The module number comes from a numeric
 * prefix of the module slug ("02-instructions" => "02", "7-x" => "07"); a module without one has no code (the UI shows no badge).
 */
export function lessonCode(moduleSlug: string, lessonIndex: number): string | null {
  const m = /^(\d{1,2})(?:-|$)/.exec(moduleSlug);
  if (!m || lessonIndex < 0) return null;
  return `${m[1]!.padStart(2, '0')}.${lessonIndex + 1}`;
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

// ---- Weeks in the learner's time zone (ADR-0024) ---------------------------
export const DEFAULT_TIME_ZONE = 'Africa/Nairobi';

const zoneCache = new Map<string, Intl.DateTimeFormat>();
function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = zoneCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    zoneCache.set(timeZone, f);
  }
  return f;
}

let supported: Set<string> | null = null;
/** True for an IANA zone this runtime knows. "UTC" is always accepted. */
export function isValidTimeZone(zone: string): boolean {
  if (zone === 'UTC') return true;
  supported ??= new Set((Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone'));
  return supported.has(zone);
}
/** A stored zone that is no longer valid falls back to Nairobi instead of failing every figure. */
export const safeTimeZone = (zone: string | null | undefined): string => (zone && isValidTimeZone(zone) ? zone : DEFAULT_TIME_ZONE);

export interface ZonedParts { year: number; month: number; day: number; hour: number; minute: number; second: number }
export function zonedParts(at: Date, timeZone: string): ZonedParts {
  const p: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(at)) if (part.type !== 'literal') p[part.type] = Number(part.value);
  return { year: p.year!, month: p.month!, day: p.day!, hour: p.hour!, minute: p.minute!, second: p.second! };
}

/** Local calendar day number (days since 1970-01-01 of the zone's own calendar). Immune to DST. */
export function localDayNumber(at: Date, timeZone: string): number {
  const z = zonedParts(at, timeZone);
  return Math.floor(Date.UTC(z.year, z.month - 1, z.day) / DAY_MS);
}
/** 0 = Monday .. 6 = Sunday, in the zone. */
export const localWeekday = (at: Date, timeZone: string): number => (((localDayNumber(at, timeZone) + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday

/** Offset of the zone from UTC at an instant, in ms (local = utc + offset). */
function offsetMs(at: Date, timeZone: string): number {
  const z = zonedParts(at, timeZone);
  return Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second) - Math.floor(at.getTime() / 1000) * 1000;
}

/** The instant at which the zone's wall clock reads `dayNumber` 00:00 (local midnight). */
export function localMidnight(dayNumber: number, timeZone: string): Date {
  const wall = dayNumber * DAY_MS;
  let guess = wall - offsetMs(new Date(wall), timeZone);
  guess = wall - offsetMs(new Date(guess), timeZone); // re-check once: the offset may differ across a DST change
  return new Date(guess);
}

/** Start of the learner's week: Monday 00:00 in their zone, as an instant. */
export function weekStartInZone(now: Date, timeZone: string): Date {
  const zone = safeTimeZone(timeZone);
  const today = localDayNumber(now, zone);
  return localMidnight(today - localWeekday(now, zone), zone);
}

/** Minutes per weekday (Mon..Sun in the zone) from completed focus blocks. A block counts on the local day it was completed. */
export function minutesByLocalWeekday(blocks: { startedAt: Date; completedAt: Date; pausedTotalMs: number }[], now: Date, timeZone: string): number[] {
  const zone = safeTimeZone(timeZone);
  const first = localDayNumber(now, zone) - localWeekday(now, zone);
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const b of blocks) {
    const day = localDayNumber(b.completedAt, zone) - first;
    if (day < 0 || day > 6) continue;
    out[day]! += Math.max(0, b.completedAt.getTime() - b.startedAt.getTime() - b.pausedTotalMs) / 60_000;
  }
  return out.map((m) => Math.round(m));
}

// ---- Study windows (ADR-0024): a plan, not a gate ---------------------------
export const MAX_WINDOWS = 21;
export const MIN_WINDOW_MINUTES = 15;
export interface WindowInput { weekday: number; start: string; end: string }
export interface StudyWindowRow { weekday: number; startMinute: number; endMinute: number }

/** "HH:MM" to minutes since midnight. `allow24` lets an END be "24:00". Null when malformed. */
export function parseClock(text: string, allow24: boolean): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(text);
  if (!m) return null;
  const h = Number(m[1]); const min = Number(m[2]);
  if (min > 59) return null;
  if (h === 24) return allow24 && min === 0 ? 1440 : null;
  return h <= 23 ? h * 60 + min : null;
}
export const formatClock = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export type WindowCheck = { ok: true; windows: StudyWindowRow[] } | { ok: false; errors: Record<string, string[]> };

/** Validates a whole replacement list. Errors are keyed `windows` (list-level) or `windows.<index>.<field>`. */
export function validateWindows(input: WindowInput[]): WindowCheck {
  const errors: Record<string, string[]> = {};
  const add = (k: string, m: string) => { (errors[k] ??= []).push(m); };
  if (input.length > MAX_WINDOWS) add('windows', `at most ${MAX_WINDOWS} windows`);
  const rows: (StudyWindowRow & { index: number })[] = [];
  input.forEach((w, i) => {
    if (!Number.isInteger(w.weekday) || w.weekday < 0 || w.weekday > 6) add(`windows.${i}.weekday`, 'must be between 0 and 6');
    const start = parseClock(w.start, false); const end = parseClock(w.end, true);
    if (start === null) add(`windows.${i}.start`, 'must be a time like 19:00');
    if (end === null) add(`windows.${i}.end`, 'must be a time like 21:00 (or 24:00)');
    if (start === null || end === null || errors[`windows.${i}.weekday`]) return;
    if (end <= start) add(`windows.${i}.end`, 'must be after the start; a window cannot cross midnight, add two windows instead');
    else if (end - start < MIN_WINDOW_MINUTES) add(`windows.${i}.end`, `must be at least ${MIN_WINDOW_MINUTES} minutes after the start`);
    else rows.push({ weekday: w.weekday, startMinute: start, endMinute: end, index: i });
  });
  const byDay = new Map<number, (StudyWindowRow & { index: number })[]>();
  for (const r of rows) byDay.set(r.weekday, [...(byDay.get(r.weekday) ?? []), r]);
  for (const list of byDay.values()) {
    list.sort((a, b) => a.startMinute - b.startMinute);
    for (let i = 1; i < list.length; i++) if (list[i]!.startMinute < list[i - 1]!.endMinute) add(`windows.${list[i]!.index}.start`, 'overlaps another window on the same day');
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, windows: rows.sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute).map(({ index: _i, ...r }) => r) };
}

export interface NextWindow { weekday: number; start: string; end: string; now: boolean }
/**
 * The window the learner is in now, else the next one to start (wrapping into next week). Pure; null with no windows.
 * `windows` are wall-clock rows in `timeZone`.
 */
export function nextStudyWindow(now: Date, timeZone: string, windows: StudyWindowRow[]): NextWindow | null {
  if (windows.length === 0) return null;
  const zone = safeTimeZone(timeZone);
  const z = zonedParts(now, zone);
  const nowWeekMinute = localWeekday(now, zone) * 1440 + z.hour * 60 + z.minute;
  let best: { w: StudyWindowRow; distance: number; active: boolean } | null = null;
  for (const w of windows) {
    const start = w.weekday * 1440 + w.startMinute; const end = w.weekday * 1440 + w.endMinute;
    const active = nowWeekMinute >= start && nowWeekMinute < end;
    const distance = active ? 0 : (start - nowWeekMinute + 7 * 1440) % (7 * 1440);
    if (!best || distance < best.distance) best = { w, distance, active };
  }
  return { weekday: best!.w.weekday, start: formatClock(best!.w.startMinute), end: formatClock(best!.w.endMinute), now: best!.active };
}
