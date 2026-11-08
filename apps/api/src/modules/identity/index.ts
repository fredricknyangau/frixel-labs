/**
 * PUBLIC INTERFACE of the Identity module.
 *
 * Other modules may import ONLY from this file (enforced by ESLint
 * `no-restricted-imports`, see eslint.config.mjs). Add something here only when
 * another module genuinely needs it.
 */
export { IdentityModule } from './identity.module.js';
export { IdentityService } from './services/identity.service.js';
export { SessionGuard } from './guards/session.guard.js';
export { StaffThrottlerGuard } from './guards/staff-throttler.guard.js';
export { RolesGuard } from './guards/roles.guard.js';
export { Roles } from './decorators/roles.decorator.js';
export { CurrentUser } from './decorators/current-user.decorator.js';
export type { AuthenticatedUser, AuthenticatedRequest, UserSummary } from './types.js';
export type { Role } from './domain/roles.js';
export { PermissionsGuard } from './guards/permissions.guard.js';
export { RequirePermissions, StaffOnly, RequireStepUp } from './decorators/permissions.decorator.js';
export { permissionsFor, isStaff, PERMISSIONS } from './domain/permissions.js';
export type { Permission } from './domain/permissions.js';
export { InviteAdminService, inviteStatus } from './services/invite-admin.service.js';
export type { InviteView, InviteStatus } from './services/invite-admin.service.js';
export { InviteAcceptedHooks } from './services/invite-hooks.js';
export type { InviteAcceptedEvent, InviteAcceptedHandler } from './services/invite-hooks.js';
export { StaffAdminService, GRANTABLE_ROLES } from './services/staff-admin.service.js';
export type { StaffMember, OwnSession, GrantableRole } from './services/staff-admin.service.js';
export { EnrolmentTokenService } from './services/enrolment-token.service.js';
