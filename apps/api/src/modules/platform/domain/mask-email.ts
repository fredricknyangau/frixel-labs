/**
 * Masks an email for admin responses (ADR-0021, Kenya Data Protection Act, 2019 s.41 data minimisation):
 * first character of the local part + five bullets + "@domain", e.g. "a•••••@example.com".
 * Anything without a usable "@" is masked completely, so a malformed value can never leak.
 * Plain TypeScript.
 */
const BULLETS = '•••••';

export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return BULLETS;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  return `${[...local][0]!.toLowerCase()}${BULLETS}@${domain}`;
}

const EMAIL_IN_TEXT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

/** Masks every email-looking substring in free text (reasons, snapshot values). */
export function maskEmailsInText(text: string): string {
  return text.replace(EMAIL_IN_TEXT, (m) => maskEmail(m));
}

/** Deep copy of a JSON value with every email in any string masked. Keys are left alone. */
export function maskEmailsDeep<T>(value: T): T {
  if (typeof value === 'string') return maskEmailsInText(value) as T;
  if (Array.isArray(value)) return value.map((v) => maskEmailsDeep(v)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, maskEmailsDeep(v)])) as T;
  }
  return value;
}
