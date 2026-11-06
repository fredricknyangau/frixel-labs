/**
 * Brute-force protection: exponential lockout derived from the login-attempt log.
 *
 * Why DERIVED (computed from an append-only log) instead of a stored counter:
 * a counter needs read-modify-write, which races under concurrency; inserts
 * into an append-only table do not.
 *
 * This is a pure function so its behaviour (the part attackers probe) is
 * covered by fast unit tests with no database.
 */
export interface AttemptRecord {
  succeeded: boolean;
  at: Date;
}

export interface LockoutPolicy {
  /** Consecutive failures allowed before lockout starts. */
  threshold: number;
  /** Lockout length at the threshold; doubles with every further failure. */
  baseSeconds: number;
  maxSeconds: number;
  /** Failures older than this are forgotten. */
  windowSeconds: number;
}

/** Per account: 5 failures, then 30s, 60s, 120s ... capped at 15 minutes. */
export const ACCOUNT_LOCKOUT: LockoutPolicy = { threshold: 5, baseSeconds: 30, maxSeconds: 900, windowSeconds: 86_400 };
/** Per IP: much higher, because many learners can share one NAT/campus IP. */
export const IP_LOCKOUT: LockoutPolicy = { threshold: 30, baseSeconds: 30, maxSeconds: 900, windowSeconds: 86_400 };

/**
 * @param attempts newest first
 * @returns whole seconds the caller must still wait (0 = not locked)
 */
export function lockoutSecondsRemaining(attempts: AttemptRecord[], policy: LockoutPolicy, now: Date): number {
  let failures = 0;
  let lastFailure: Date | undefined;
  for (const attempt of attempts) {
    // A success ends the streak: only failures AFTER the last success count.
    if (attempt.succeeded) break;
    if ((now.getTime() - attempt.at.getTime()) / 1000 > policy.windowSeconds) break;
    failures += 1;
    lastFailure ??= attempt.at;
  }
  if (failures < policy.threshold || !lastFailure) return 0;

  const delay = Math.min(policy.maxSeconds, policy.baseSeconds * 2 ** (failures - policy.threshold));
  const unlockAt = lastFailure.getTime() + delay * 1000;
  return Math.max(0, Math.ceil((unlockAt - now.getTime()) / 1000));
}
