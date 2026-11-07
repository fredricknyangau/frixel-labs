/**
 * Password policy, following current NIST SP 800-63B guidance: length matters,
 * composition rules ("one uppercase, one symbol") do not. Returns a list of
 * problems (empty = acceptable) so the API can report them all at once.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export function passwordProblems(password: string, context: { email: string; displayName: string }): string[] {
  const problems: string[] = [];
  const length = [...password].length; // count characters, not UTF-16 units
  if (length < PASSWORD_MIN_LENGTH) problems.push(`must be at least ${PASSWORD_MIN_LENGTH} characters`);
  if (length > PASSWORD_MAX_LENGTH) problems.push(`must be at most ${PASSWORD_MAX_LENGTH} characters`);
  if (/^(.)\1+$/u.test(password)) problems.push('must not be a single repeated character');

  const lower = password.toLowerCase();
  const localPart = context.email.split('@')[0]?.toLowerCase() ?? '';
  if (lower === context.email.toLowerCase() || (localPart.length >= 6 && lower.includes(localPart))) {
    problems.push('must not contain your e-mail address');
  }
  if (context.displayName.trim().length >= 6 && lower.includes(context.displayName.trim().toLowerCase())) {
    problems.push('must not contain your name');
  }
  return problems;
}
