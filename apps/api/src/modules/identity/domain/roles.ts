/**
 * Roles. Plain TypeScript (no Nest, no Prisma) so it can be unit-tested and
 * reused anywhere. Must match the CHECK constraints in the identity migration.
 */
export const ROLES = ['learner', 'instructor', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
