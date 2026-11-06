import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AppError } from '../../../core/errors/app-error.js';
import type { AuthenticatedRequest, AuthenticatedUser } from '../types.js';

/**
 * `@CurrentUser() user: AuthenticatedUser`: the identity SessionGuard
 * established. Param decorators are the idiomatic way to read per-request
 * context without touching `req` in controllers.
 */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthenticatedUser => {
  const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!request.auth) throw AppError.unauthenticated(); // route forgot @UseGuards(SessionGuard)
  return request.auth;
});
