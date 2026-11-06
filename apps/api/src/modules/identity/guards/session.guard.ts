import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { AppError } from '../../../core/errors/app-error.js';
import { IdentityService } from '../services/identity.service.js';
import type { AuthenticatedRequest } from '../types.js';

/**
 * Authentication: "who is calling?" (ADR-0006). Reads the HttpOnly session
 * cookie, asks Identity to resolve it, and attaches the result to the request.
 *
 * It depends ONLY on IdentityService (exported) and AppConfig (global), so it
 * can be used by other modules' controllers without Identity exporting its
 * internals. Authentication alone is NOT authorization: services still check
 * that this user may access the specific resource.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityService,
    private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.[this.config.sessionCookieName];
    if (typeof token !== 'string' || token.length === 0) throw AppError.unauthenticated();

    const auth = await this.identity.authenticate(token);
    if (!auth) throw AppError.unauthenticated();
    request.auth = auth;
    return true;
  }
}
