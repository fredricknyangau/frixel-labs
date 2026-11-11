import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, type AuthenticatedUser } from '../../identity/index.js';
import { buildRegistry } from '../../platform/index.js';

/**
 * The console's navigation, built from the typed registry and filtered by the caller's permissions
 * (ADR-0021). Hiding an item is a convenience: every target endpoint still enforces its own permission.
 */
@Controller({ path: 'admin/registry', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminRegistryController {
  @Get()
  @StaffOnly()
  registry(@CurrentUser() auth: AuthenticatedUser) {
    return buildRegistry(new Set<string>(permissionsFor(auth.roles)));
  }
}
