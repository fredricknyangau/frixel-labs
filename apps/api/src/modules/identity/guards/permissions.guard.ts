import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../../core/errors/app-error.js';
import { PERMISSIONS_KEY, STAFF_ONLY_KEY, STEP_UP_KEY } from '../decorators/permissions.decorator.js';
import { hasPermissions, type Permission } from '../domain/permissions.js';
import { isStepUpFresh } from '../domain/session-policy.js';
import type { AuthenticatedRequest } from '../types.js';

/**
 * Authorization for admin routes (ADR-0019). Must run AFTER SessionGuard:
 * `@UseGuards(SessionGuard, PermissionsGuard)`.
 *
 * DENY BY DEFAULT: a route with neither @RequirePermissions nor @StaffOnly is refused,
 * so forgetting the decorator can never open a route. Order of answers:
 *   no session -> 401 | not staff (learner) -> 403 | staff without MFA -> 401 mfa_required
 *   | missing permission -> 403 | stale step-up -> 401 step_up_required
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(PERMISSIONS_KEY, targets);
    const staffOnly = this.reflector.getAllAndOverride<boolean | undefined>(STAFF_ONLY_KEY, targets) === true;
    const stepUp = this.reflector.getAllAndOverride<boolean | undefined>(STEP_UP_KEY, targets) === true;

    const auth = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!auth) throw AppError.unauthenticated();
    if (!auth.isStaff) throw AppError.forbidden();
    if (!auth.mfaVerified) throw new AppError(401, 'mfa_required', 'Multi-factor authentication is required');
    if (!required && !staffOnly) throw AppError.forbidden(); // undeclared route: deny
    if (required && !hasPermissions(auth.roles, required)) throw AppError.forbidden();
    if (stepUp && !isStepUpFresh(auth.stepUpAt, new Date())) {
      throw new AppError(401, 'step_up_required', 'Confirm with a fresh authenticator code');
    }
    return true;
  }
}
