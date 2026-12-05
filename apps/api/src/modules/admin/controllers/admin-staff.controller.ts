import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import {
  CurrentUser,
  PermissionsGuard,
  RequirePermissions,
  EnrolmentTokenService,
  InviteAdminService,
  RequireStepUp,
  SessionGuard,
  StaffAdminService,
  type AuthenticatedRequest,
  type AuthenticatedUser,
} from '../../identity/index.js';
import { maskEmail, OutboxService } from '../../platform/index.js';
import { auditContextFor } from '../audit-context.js';
import { withMaskedEmail } from '../masked.js';
import { ReasonDto } from '../dto/onboarding.dto.js';
import { ChangeRoleDto, CreateStaffInviteDto, SetStatusDto } from '../dto/staff.dto.js';

/**
 * Team and access. Roles, account status and MFA resets are the highest-risk actions in the console:
 * they need identity.staff:write AND a fresh authenticator code (@RequireStepUp, 10 minutes).
 */
@Controller({ path: 'admin', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminStaffController {
  constructor(
    private readonly staff: StaffAdminService,
    private readonly enrolment: EnrolmentTokenService,
    private readonly invites: InviteAdminService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly outbox: OutboxService,
  ) {}

  @Get('staff')
  @RequirePermissions('identity.staff:read')
  async list(@CurrentUser() auth: AuthenticatedUser) {
    // Masked for everyone; the caller's own row also carries the full address (api-contract, Changed in v2).
    const items = (await this.staff.listStaff()).map((m) => ({ ...withMaskedEmail(m), ...(m.id === auth.userId ? { email: m.email } : {}) }));
    return { items };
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

  /**
   * Issues the single-use, 24-hour code a staff member needs to set up their authenticator (first enrolment or
   * after a reset). Replaces the CLI's `issue-staff-enrolment`; same service. The code is returned ONCE here and
   * is never stored (only its hash) or written to the audit row or the logs.
   */
  @Post('staff/invites')
  @RequirePermissions('identity.staff:write')
  @RequireStepUp()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async createStaffInvite(
    @Body() body: CreateStaffInviteDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const ctx = auditContextFor(req, auth);
    const { created, link, emailStatus } = await this.prisma.$transaction(async (tx) => {
      const c = await this.invites.createStaff(tx, { email: body.email, role: body.role, reason: body.reason }, ctx);
      const inviteLink = `${this.config.inviteBaseUrl}/invite/${c.token}`;
      const expiresText = c.expiresAt.toUTCString();
      const status = await this.outbox.enqueueEmail(tx, {
        kind: 'invite_issued',
        dedupeKey: `staff_invite:${c.id}`,
        to: c.email,
        build: () => ({
          fromName: 'Frixel Labs Admin',
          subject: `You have been invited to Frixel Admin (${c.role})`,
          text: [
            `You have been invited to Frixel Admin as ${c.role}.`,
            '',
            `Accept your single-use invite link (expires ${expiresText}):`,
            inviteLink,
            '',
            'After creating your password, sign in to Frixel Admin and enter the authenticator enrolment code sent separately by an admin.',
          ].join('\n'),
          html: `<p>You have been invited to <strong>Frixel Admin</strong> as <code>${c.role}</code>.</p><p><a href="${inviteLink}">Accept your single-use invite</a> (expires ${expiresText}).</p><p>After creating your password, sign in to Frixel Admin and enter the authenticator enrolment code sent separately by an admin.</p>`,
        }),
      });
      return { created: c, link: inviteLink, emailStatus: status };
    });
    this.outbox.kick();
    return {
      invite: {
        id: created.id,
        email_masked: maskEmail(created.email),
        expires_at: created.expiresAt,
        link,
        email: emailStatus,
      },
    };
  }

  @Post('staff/:id/enrolment-code')
  @RequirePermissions('identity.staff:write')
  @RequireStepUp()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async issueEnrolmentCode(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ReasonDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const issued = await this.enrolment.issueForStaff(auditContextFor(req, auth), id, body.reason);
    return { code: issued.token, expires_at: issued.expiresAt };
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
