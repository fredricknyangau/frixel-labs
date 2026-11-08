/**
 * Redaction of audit snapshots (ADR-0020). Defence in depth: callers already
 * build `before`/`after` from explicit field lists; this removes anything that
 * still looks like a credential. Plain TypeScript.
 */
export const REDACTED = '[redacted]';

/** Key names whose values must never reach the audit log. Deliberately broad. */
const SENSITIVE_KEY = /token|password|passwd|secret|code|hash|totp|otp|cookie|authorization|credential|ciphertext|api[_-]?key/i;
const MAX_DEPTH = 6;
const MAX_STRING = 500;

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (depth > MAX_DEPTH) return REDACTED;
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}...` : value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      if (inner === undefined) continue;
      out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(inner, depth + 1);
    }
    return out;
  }
  return REDACTED; // functions, symbols
}

/** Action names: `domain.entity.verb`, lower snake case, 2-4 dot-separated parts (matches the DB CHECK). */
export const ACTION_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,3}$/;
