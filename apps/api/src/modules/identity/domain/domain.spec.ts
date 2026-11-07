import { describe, expect, it } from 'vitest';
import { ACCOUNT_LOCKOUT, lockoutSecondsRemaining, type AttemptRecord } from './lockout.js';
import { passwordProblems } from './password-policy.js';
import { isSessionLive, newSessionTimes, slidingExpiry } from './session-policy.js';
import { accountKeyFor, generateToken, hashToken, looksLikeToken } from './token.js';

const now = new Date('2026-11-06T12:00:00Z');
const ago = (s: number) => new Date(now.getTime() - s * 1000);
const fails = (n: number, secondsAgoNewest = 1): AttemptRecord[] =>
  Array.from({ length: n }, (_, i) => ({ succeeded: false, at: ago(secondsAgoNewest + i) }));

describe('lockoutSecondsRemaining', () => {
  it('does not lock below the threshold', () => {
    expect(lockoutSecondsRemaining(fails(4), ACCOUNT_LOCKOUT, now)).toBe(0);
  });
  it('locks at the threshold for the base delay', () => {
    expect(lockoutSecondsRemaining(fails(5, 0), ACCOUNT_LOCKOUT, now)).toBe(30);
  });
  it('doubles with each additional failure and caps', () => {
    expect(lockoutSecondsRemaining(fails(6, 0), ACCOUNT_LOCKOUT, now)).toBe(60);
    expect(lockoutSecondsRemaining(fails(7, 0), ACCOUNT_LOCKOUT, now)).toBe(120);
    expect(lockoutSecondsRemaining(fails(30, 0), ACCOUNT_LOCKOUT, now)).toBe(900);
  });
  it('expires once the delay has elapsed', () => {
    expect(lockoutSecondsRemaining(fails(5, 31), ACCOUNT_LOCKOUT, now)).toBe(0);
  });
  it('a success resets the streak', () => {
    const attempts: AttemptRecord[] = [{ succeeded: true, at: ago(0) }, ...fails(10, 1)];
    expect(lockoutSecondsRemaining(attempts, ACCOUNT_LOCKOUT, now)).toBe(0);
  });
  it('forgets failures older than the window', () => {
    expect(lockoutSecondsRemaining(fails(6, 86_400 + 10), ACCOUNT_LOCKOUT, now)).toBe(0);
  });
});

describe('passwordProblems', () => {
  const ctx = { email: 'learner@example.com', displayName: 'Ada Lovelace' };
  it('accepts a long passphrase', () => expect(passwordProblems('correct horse battery staple', ctx)).toEqual([]));
  it('rejects short, repeated, and e-mail-derived passwords', () => {
    expect(passwordProblems('short', ctx)).not.toEqual([]);
    expect(passwordProblems('aaaaaaaaaaaaaaaa', ctx)).not.toEqual([]);
    expect(passwordProblems('my-learner@example.com-123', ctx)).not.toEqual([]);
  });
  it('rejects passwords longer than the max', () => expect(passwordProblems('x1'.repeat(70), ctx)).not.toEqual([]));
});

describe('tokens', () => {
  it('generates unique 43-char tokens and hashes deterministically', () => {
    const a = generateToken();
    expect(looksLikeToken(a)).toBe(true);
    expect(a).not.toBe(generateToken());
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).not.toContain(a);
  });
  it('rejects malformed tokens', () => {
    expect(looksLikeToken('short')).toBe(false);
    expect(looksLikeToken('a'.repeat(43) + "'; DROP TABLE")).toBe(false);
  });
  it('account keys are case-insensitive and not the e-mail itself', () => {
    expect(accountKeyFor(' Fred@X.com ')).toBe(accountKeyFor('fred@x.com'));
    expect(accountKeyFor('fred@x.com')).not.toContain('fred');
  });
});

describe('session policy', () => {
  it('sliding expiry never exceeds the absolute limit', () => {
    const { absoluteExpiresAt } = newSessionTimes(now);
    const late = new Date(absoluteExpiresAt.getTime() - 86_400_000);
    expect(slidingExpiry(late, absoluteExpiresAt).getTime()).toBe(absoluteExpiresAt.getTime());
  });
  it('detects expired and revoked sessions', () => {
    const t = newSessionTimes(now);
    expect(isSessionLive({ ...t, revokedAt: null }, now)).toBe(true);
    expect(isSessionLive({ ...t, revokedAt: now }, now)).toBe(false);
    expect(isSessionLive({ ...t, revokedAt: null }, new Date(now.getTime() + 15 * 86_400_000))).toBe(false);
  });
});
