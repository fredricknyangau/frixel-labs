import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  PermissionsGuard,
  RequirePermissions,
  RequireStepUp,
  SessionGuard,
  StaffAdminService,
  type AuthenticatedRequest,
  type AuthenticatedUser,
} from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { ReasonDto } from '../dto/onboarding.dto.js';
import { ChangeRoleDto, SetStatusDto } from '../dto/staff.dto.js';

/**
 * Team and access. Roles, account status and MFA resets are the highest-risk actions in the console:
 * they need identity.staff:write AND a fresh authenticator code (@RequireStepUp, 10 minutes).
 */
@Controller({ path: 'admin', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminStaffController {
  constructor(private readonly staff: StaffAdminService) {}

  @Get('staff')
  @RequirePermissions('identity.staff:read')
  async list() {
    return { items: await this.staff.listStaff() };
  }

  @Post('staff/:id/roles')
  @RequirePermissions('identity.staff:write')
  @RequireStepUp()
  @HttpCode(200)
  async changeRole(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ChangeRoleDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.staff.changeRole(auditContextFor(req, auth), id, body);
  }

  @Post('users/:id/status')
  @RequirePermissions('identity.staff:write')
  @RequireStepUp()
  @HttpCode(204)
  async setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SetStatusDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.staff.setStatus(auditContextFor(req, auth), id, body);
  }

  @Post('staff/:id/mfa/reset')
  @RequirePermissions('identity.staff:write')
  @RequireStepUp()
  @HttpCode(204)
  async resetMfa(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ReasonDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.staff.resetMfa(auditContextFor(req, auth), id, body.reason);
  }

  @Get('sessions')
  @RequirePermissions('identity.sessions:revoke-own')
  async ownSessions(@CurrentUser() auth: AuthenticatedUser) {
    return { items: await this.staff.ownSessions(auth.userId, auth.sessionId) };
  }

  @Post('sessions/:id/revoke')
  @RequirePermissions('identity.sessions:revoke-own')
  @HttpCode(204)
  async revokeSession(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.staff.revokeOwnSession(auditContextFor(req, auth), id);
  }
}
