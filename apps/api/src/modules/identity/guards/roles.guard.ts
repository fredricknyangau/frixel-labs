import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../../core/errors/app-error.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { Role } from '../domain/roles.js';
import type { AuthenticatedRequest } from '../types.js';

/** Authorization by role. Must run AFTER SessionGuard: `@UseGuards(SessionGuard, RolesGuard)`. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;
    const auth = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!auth) throw AppError.unauthenticated();
    if (!required.some((role) => auth.roles.includes(role))) throw AppError.forbidden();
    return true;
  }
}
