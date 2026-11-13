/**
 * Role -> permission map (ADR-0019). Code, not tables, in v1. Plain TypeScript.
 * Authorization is deny-by-default: a role gets only what is listed here.
 */
import type { Role } from './roles.js';

export const PERMISSIONS = [
  'academy.requests:read',
  'academy.requests:decide',
  'academy.invites:read',
  'academy.invites:write',
  'academy.learners:read',
  'academy.pii:reveal',
  'academy.access:write',
  'academy.submissions:read',
  'academy.submissions:review',
  'academy.submissions:defense',
  'academy.catalogue:read',
  'academy.insights:read',
  'academy.feedback:read',
  'academy.feedback:triage',
  'academy.portfolios:read',
  'academy.portfolios:moderate',
  'academy.requests:export',
  'platform.people:read',
  'platform.dsar:write',
  'identity.staff:read',
  'identity.staff:write',
  'identity.sessions:revoke-own',
  'platform.audit:read',
  'platform.products:read',
  'platform.messages:read',
  'platform.messages:write',
  'site.leads:read',
  'site.leads:write',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const INSTRUCTOR: readonly Permission[] = [
  'academy.learners:read',
  'academy.submissions:read',
  'academy.submissions:review',
  'academy.submissions:defense',
  'academy.catalogue:read',
  'academy.insights:read',
  'identity.sessions:revoke-own',
];

export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  learner: [],
  instructor: INSTRUCTOR,
  admin: PERMISSIONS,
};

/** Staff = anyone who can use the admin console. These roles need MFA and short sessions. */
export const STAFF_ROLES: readonly Role[] = ['instructor', 'admin'];

export function isStaff(roles: readonly Role[]): boolean {
  return roles.some((role) => STAFF_ROLES.includes(role));
}

export function permissionsFor(roles: readonly Role[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of roles) for (const permission of ROLE_PERMISSIONS[role]) set.add(permission);
  return [...set];
}

/** True only if the roles together hold EVERY required permission. */
export function hasPermissions(roles: readonly Role[], required: readonly Permission[]): boolean {
  const held = new Set(permissionsFor(roles));
  return required.every((permission) => held.has(permission));
}
