/** Session lifetime rules (ADR-0014). Pure functions of "now". */
export const SESSION_SLIDING_DAYS = 14;
export const SESSION_ABSOLUTE_DAYS = 30;
/** Don't write to the database on every request: refresh `last_seen_at` at most this often. */
export const SESSION_TOUCH_INTERVAL_SECONDS = 300;

const DAY_MS = 86_400_000;

/** Staff sessions (ADR-0019): 30 min idle, 12 h absolute. Applied from the user's roles, never from the host. */
export const STAFF_IDLE_MINUTES = 30;
export const STAFF_ABSOLUTE_HOURS = 12;
/** Staff sessions refresh `last_seen_at` more often so 30 min idle is accurate. */
export const STAFF_TOUCH_INTERVAL_SECONDS = 60;
/** A step-up TOTP is fresh for this long (role changes, suspensions). */
export const STEP_UP_WINDOW_MINUTES = 10;

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/** `staff` defaults to false: learner behaviour is unchanged. */
export function newSessionTimes(now: Date, staff = false): { expiresAt: Date; absoluteExpiresAt: Date } {
  const absoluteExpiresAt = new Date(now.getTime() + (staff ? STAFF_ABSOLUTE_HOURS * HOUR_MS : SESSION_ABSOLUTE_DAYS * DAY_MS));
  return { expiresAt: slidingExpiry(now, absoluteExpiresAt, staff), absoluteExpiresAt };
}

/** Sliding window (14 days learners, 30 minutes staff), never beyond the absolute limit. */
export function slidingExpiry(now: Date, absoluteExpiresAt: Date, staff = false): Date {
  const sliding = now.getTime() + (staff ? STAFF_IDLE_MINUTES * MINUTE_MS : SESSION_SLIDING_DAYS * DAY_MS);
  return new Date(Math.min(sliding, absoluteExpiresAt.getTime()));
}

export function isStepUpFresh(stepUpAt: Date | null, now: Date): boolean {
  return stepUpAt !== null && now.getTime() - stepUpAt.getTime() <= STEP_UP_WINDOW_MINUTES * MINUTE_MS;
}

export function isSessionLive(
  session: { expiresAt: Date; absoluteExpiresAt: Date; revokedAt: Date | null },
  now: Date,
): boolean {
  return session.revokedAt === null && session.expiresAt > now && session.absoluteExpiresAt > now;
}

export function shouldTouch(lastSeenAt: Date, now: Date, staff = false): boolean {
  const interval = staff ? STAFF_TOUCH_INTERVAL_SECONDS : SESSION_TOUCH_INTERVAL_SECONDS;
  return (now.getTime() - lastSeenAt.getTime()) / 1000 >= interval;
}
