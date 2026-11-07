/** Session lifetime rules (ADR-0014). Pure functions of "now". */
export const SESSION_SLIDING_DAYS = 14;
export const SESSION_ABSOLUTE_DAYS = 30;
/** Don't write to the database on every request: refresh `last_seen_at` at most this often. */
export const SESSION_TOUCH_INTERVAL_SECONDS = 300;

const DAY_MS = 86_400_000;

export function newSessionTimes(now: Date): { expiresAt: Date; absoluteExpiresAt: Date } {
  const absoluteExpiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_DAYS * DAY_MS);
  return { expiresAt: slidingExpiry(now, absoluteExpiresAt), absoluteExpiresAt };
}

/** Sliding window: 14 days from now, but never beyond the absolute limit. */
export function slidingExpiry(now: Date, absoluteExpiresAt: Date): Date {
  const sliding = now.getTime() + SESSION_SLIDING_DAYS * DAY_MS;
  return new Date(Math.min(sliding, absoluteExpiresAt.getTime()));
}

export function isSessionLive(
  session: { expiresAt: Date; absoluteExpiresAt: Date; revokedAt: Date | null },
  now: Date,
): boolean {
  return session.revokedAt === null && session.expiresAt > now && session.absoluteExpiresAt > now;
}

export function shouldTouch(lastSeenAt: Date, now: Date): boolean {
  return (now.getTime() - lastSeenAt.getTime()) / 1000 >= SESSION_TOUCH_INTERVAL_SECONDS;
}
