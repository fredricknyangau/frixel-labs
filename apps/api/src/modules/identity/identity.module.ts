import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfig } from '../../core/config/app-config.js';
import { PlatformModule } from '../platform/index.js';
import { AccountController } from './controllers/account.controller.js';
import { AuthController } from './controllers/auth.controller.js';
import { MfaController } from './controllers/mfa.controller.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SessionGuard } from './guards/session.guard.js';
import { StaffThrottlerGuard } from './guards/staff-throttler.guard.js';
import { InviteRepository } from './repositories/invite.repository.js';
import { LoginAttemptRepository } from './repositories/login-attempt.repository.js';
import { MfaRepository } from './repositories/mfa.repository.js';
import { SessionRepository } from './repositories/session.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { AccountService } from './services/account.service.js';
import { AuthService } from './services/auth.service.js';
import { IdentityService } from './services/identity.service.js';
import { MfaService } from './services/mfa.service.js';
import { EnrolmentTokenService } from './services/enrolment-token.service.js';
import { StaffAdminService } from './services/staff-admin.service.js';
import { InviteAcceptedHooks } from './services/invite-hooks.js';
import { InviteAdminService } from './services/invite-admin.service.js';
import { InviteService } from './services/invite.service.js';
import { PasswordService } from './services/password.service.js';
import { SessionService } from './services/session.service.js';

/**
 * The Identity module. `exports` is its PUBLIC INTERFACE: everything not listed
 * is private to this module and Nest will refuse to inject it elsewhere
 * (the ESLint boundary rule additionally forbids importing the files).
 *
 *   exported: IdentityService, SessionGuard, RolesGuard, PermissionsGuard
 *   (the @Roles() and @CurrentUser() decorators are plain functions exported from index.ts)
 */
@Module({
  imports: [
    PlatformModule,
    // In-memory per-IP rate limit for auth routes (ADR-0014: with a single API
    // instance this is enough; PostgreSQL-backed lockout survives restarts).
    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ throttlers: [{ ttl: 60_000, limit: config.authThrottleLimit }] }),
    }),
  ],
  controllers: [AuthController, AccountController, MfaController],
  providers: [
    AuthService,
    AccountService,
    IdentityService,
    InviteService,
    PasswordService,
    SessionService,
    SessionGuard,
    StaffThrottlerGuard,
    RolesGuard,
    PermissionsGuard,
    MfaService,
    MfaRepository,
    InviteAdminService,
    InviteAcceptedHooks,
    StaffAdminService,
    EnrolmentTokenService,
    UserRepository,
    SessionRepository,
    InviteRepository,
    LoginAttemptRepository,
  ],
  exports: [ThrottlerModule, StaffThrottlerGuard, IdentityService, SessionGuard, RolesGuard, PermissionsGuard, InviteAdminService, InviteAcceptedHooks, StaffAdminService, EnrolmentTokenService],
})
export class IdentityModule {}
