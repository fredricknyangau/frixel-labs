/**
 * Masks an email for admin responses (ADR-0021, Kenya DPA 2022 s.41 data minimisation):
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
