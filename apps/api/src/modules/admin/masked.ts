import { maskEmail } from '../platform/index.js';

/** Replaces `email` with `email_masked` (ADR-0021). Every admin read goes through this; only the reveal endpoints return a full address. */
export function withMaskedEmail<T extends { email: string }>(row: T): Omit<T, 'email'> & { email_masked: string } {
  const { email, ...rest } = row;
  return { ...rest, email_masked: maskEmail(email) };
}
