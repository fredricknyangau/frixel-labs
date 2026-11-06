import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfig } from '../../core/config/app-config.js';
import { AuthController } from './controllers/auth.controller.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SessionGuard } from './guards/session.guard.js';
import { InviteRepository } from './repositories/invite.repository.js';
import { LoginAttemptRepository } from './repositories/login-attempt.repository.js';
import { SessionRepository } from './repositories/session.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { AuthService } from './services/auth.service.js';
import { IdentityService } from './services/identity.service.js';
import { InviteService } from './services/invite.service.js';
import { PasswordService } from './services/password.service.js';
import { SessionService } from './services/session.service.js';

/**
 * The Identity module. `exports` is its PUBLIC INTERFACE: everything not listed
 * is private to this module and Nest will refuse to inject it elsewhere
 * (the ESLint boundary rule additionally forbids importing the files).
 *
 *   exported: IdentityService, SessionGuard, RolesGuard
 *   (the @Roles() and @CurrentUser() decorators are plain functions exported from index.ts)
 */
@Module({
  imports: [
    // In-memory per-IP rate limit for auth routes (ADR-0014: with a single API
    // instance this is enough; PostgreSQL-backed lockout survives restarts).
    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ throttlers: [{ ttl: 60_000, limit: config.authThrottleLimit }] }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    IdentityService,
    InviteService,
    PasswordService,
    SessionService,
    SessionGuard,
    RolesGuard,
    UserRepository,
    SessionRepository,
    InviteRepository,
    LoginAttemptRepository,
  ],
  exports: [IdentityService, SessionGuard, RolesGuard],
})
export class IdentityModule {}
