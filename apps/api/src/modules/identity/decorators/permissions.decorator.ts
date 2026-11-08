import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../domain/permissions.js';

export const PERMISSIONS_KEY = 'frixel:permissions';
export const STAFF_ONLY_KEY = 'frixel:staff-only';
export const STEP_UP_KEY = 'frixel:step-up';

/** `@RequirePermissions('academy.requests:decide')`: caller needs ALL listed permissions (ADR-0019). Use with PermissionsGuard. */
export const RequirePermissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);

/** Any MFA-verified staff member, no specific permission (for example "who am I"). PermissionsGuard denies routes with neither decorator. */
export const StaffOnly = () => SetMetadata(STAFF_ONLY_KEY, true);

/** The caller must have passed a TOTP step-up in the last 10 minutes (role changes, suspensions). */
export const RequireStepUp = () => SetMetadata(STEP_UP_KEY, true);
