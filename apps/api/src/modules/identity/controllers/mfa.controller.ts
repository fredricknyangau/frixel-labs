import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppConfig } from '../../../core/config/app-config.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { BeginEnrolDto, ConfirmEnrolDto, TotpCodeDto, VerifyMfaDto } from '../dto/mfa.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import { MfaService } from '../services/mfa.service.js';
import type { AuthenticatedRequest, AuthenticatedUser } from '../types.js';

/**
 * Staff MFA endpoints (ADR-0019). They need a session but NOT a verified one (that is
 * what they establish). Transport only: parse, call one service method, set the cookie.
 * Verification and enrolment replace the session, so the cookie is re-issued with the
 * same flags as sign-in.
 */
@Controller({ path: 'auth/mfa', version: '1' })
@UseGuards(SessionGuard)
export class MfaController {
  constructor(
    private readonly mfa: MfaService,
    private readonly config: AppConfig,
  ) {}

  @Get('status')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.mfa.status(user);
  }

  @Post('enrol/begin')
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  begin(@CurrentUser() user: AuthenticatedUser, @Body() body: BeginEnrolDto, @Req() req: AuthenticatedRequest) {
    return this.mfa.beginEnrol(user, body.password, body.enrolmentToken, this.ctx(req));
  }

  @Post('enrol/confirm')
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  async confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ConfirmEnrolDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.mfa.confirmEnrol(user, body.code, body.enrolmentToken, this.ctx(req));
    this.setSessionCookie(res, result.sessionToken, result.sessionExpiresAt);
    return { recoveryCodes: result.recoveryCodes };
  }

  @Post('verify')
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  async verify(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: VerifyMfaDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.mfa.verify(user, body, this.ctx(req));
    this.setSessionCookie(res, result.sessionToken, result.sessionExpiresAt);
    return { verified: true };
  }

  @Post('step-up')
  @UseGuards(ThrottlerGuard)
  @HttpCode(204)
  async stepUp(@CurrentUser() user: AuthenticatedUser, @Body() body: TotpCodeDto, @Req() req: AuthenticatedRequest) {
    await this.mfa.stepUp(user, body.code, this.ctx(req));
  }

  private ctx(req: AuthenticatedRequest) {
    return { ip: req.ip ?? 'unknown', requestId: (req as { id?: unknown }).id as string | undefined };
  }

  /** Same flags as sign-in (AuthController.login): HttpOnly, Secure except localhost, SameSite=Lax, host-only. */
  private setSessionCookie(res: Response, token: string, expires: Date): void {
    res.cookie(this.config.sessionCookieName, token, {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
      expires,
    });
  }
}
