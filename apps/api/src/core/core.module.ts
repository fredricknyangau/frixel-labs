import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AppConfig } from './config/app-config.js';
import { PrismaModule } from './database/prisma.module.js';
import { AllExceptionsFilter } from './errors/all-exceptions.filter.js';
import { CsrfGuard } from './http/csrf.guard.js';
import { createValidationPipe } from './http/validation.js';

/**
 * Cross-cutting infrastructure shared by every domain module.
 *
 * APP_FILTER / APP_GUARD / APP_PIPE register GLOBAL filters, guards and pipes
 * through DI (instead of `app.useGlobal...` in main.ts). That way they are
 * active in e2e tests that build the app from AppModule, and they can inject
 * other providers (CsrfGuard needs AppConfig).
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    AppConfig,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_PIPE, useFactory: createValidationPipe },
  ],
  exports: [AppConfig, PrismaModule],
})
export class CoreModule {}
