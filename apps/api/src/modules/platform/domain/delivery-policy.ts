/**
 * Delivery rules for the outbox (ADR-0023): retry schedule, daily email cap, stale-lease window. Plain TypeScript.
 */
import { nairobiDayStart } from './nairobi-days.js';

const MINUTE = 60_000;
/** Wait after the 1st, 2nd, ... 5th failed attempt. The 6th failure makes the message dead. */
export const BACKOFF_MS = [1 * MINUTE, 5 * MINUTE, 30 * MINUTE, 120 * MINUTE, 360 * MINUTE] as const;
export const MAX_ATTEMPTS = 6;
/** A claimed row's lease: if it is still `sending` after this, the poller returns it to `pending`. */
export const LEASE_MS = 5 * MINUTE;
export const EMAIL_DAILY_CAP = 400;
export const CLAIM_BATCH = 10;
export const RETENTION_DAYS = 90;

export type FailureDecision = { dead: true } | { dead: false; delayMs: number };

/** `attemptsAfter` counts the attempt that just failed. A provider `retryAfterMs` can only lengthen the wait. */
export function afterFailure(attemptsAfter: number, retryable: boolean, retryAfterMs = 0): FailureDecision {
  if (!retryable || attemptsAfter >= MAX_ATTEMPTS) return { dead: true };
  const base = BACKOFF_MS[Math.min(attemptsAfter, BACKOFF_MS.length) - 1]!;
  return { dead: false, delayMs: Math.max(base, retryAfterMs) };
}

export function emailsRemainingToday(sentToday: number, cap = EMAIL_DAILY_CAP): number {
  return Math.max(0, cap - sentToday);
}

/** When a capped email may be tried again: 00:00 Nairobi tomorrow. */
export function nextNairobiDayStart(now: Date): Date {
  return new Date(nairobiDayStart(now).getTime() + 86_400_000);
}
