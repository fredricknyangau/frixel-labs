import { createHash, randomBytes } from 'node:crypto';

/**
 * Opaque random tokens (session cookies and invite links).
 *
 * 32 random bytes = 256 bits of entropy: unguessable, so a fast hash (SHA-256)
 * is the right way to store them. (Passwords are different: they have low
 * entropy and need a slow, salted hash: argon2id.)
 *
 * Only the SHA-256 is stored in the database. If the database leaks, the
 * stored values cannot be replayed as cookies or invite links.
 */
export function generateToken(): string {
  return randomBytes(32).toString('base64url'); // 43 URL-safe characters
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Shape check, so malformed input never reaches the database. */
export function looksLikeToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Key used for login-attempt tracking (hash, not the typed string). */
export function accountKeyFor(email: string): string {
  return createHash('sha256').update(`account:${normaliseEmail(email)}`).digest('hex');
}
