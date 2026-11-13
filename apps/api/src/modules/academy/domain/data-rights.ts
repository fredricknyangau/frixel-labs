/** Pure helpers for data rights (ADR-0022). No Nest, no Prisma. */

/** The placeholder email an erased account carries. */
export const erasedEmail = (userId: string): string => `erased+${userId}@invalid`;

export const isErasedEmail = (email: string, userId: string): boolean => email.toLowerCase() === erasedEmail(userId).toLowerCase();

/** Case-insensitive, whitespace-trimmed comparison; the real address is never returned to the caller. */
export const sameEmail = (typed: string, actual: string): boolean => typed.trim().toLowerCase() === actual.trim().toLowerCase();

const toSnake = (key: string): string => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Row from Prisma (camelCase keys, Date values) to an export object (snake_case keys, ISO dates, BigInt as a number). Top-level keys only. */
export function snakeKeys(row: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toSnake(k), v instanceof Date ? v.toISOString() : typeof v === 'bigint' ? Number(v) : v]));
}
