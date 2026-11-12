import { Body, Controller, Get, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppConfig } from '../../../core/config/app-config.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { AcceptInviteDto, LoginDto } from '../dto/auth.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import { AuthService } from '../services/auth.service.js';
import { IdentityService } from '../services/identity.service.js';
import type { AuthenticatedRequest, AuthenticatedUser } from '../types.js';

/**
 * Transport layer only (ADR-0011): parse input, call ONE service method, set
 * the cookie. No business rules here.
 *
 * ThrottlerGuard rate-limits the CREDENTIAL routes (login, invite accept) per client
 * IP, on top of the per-account lockout in AuthService. It is deliberately NOT applied
 * to /auth/me or /auth/logout: the web app calls /auth/me on every page render, and
 * throttling it logged busy learners out of the UI (found during subdomain testing).
 */
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly identity: IdentityService,
    private readonly config: AppConfig,
  ) {}

  @Post('invites/:token/accept')
  @UseGuards(ThrottlerGuard)
  async acceptInvite(@Param('token') token: string, @Body() body: AcceptInviteDto) {
    return { user: await this.auth.acceptInvite(token, body) };
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  async login(@Body() body: LoginDto, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const presented = req.cookies?.[this.config.sessionCookieName];
    const result = await this.auth.login(body, {
      ip: req.ip ?? 'unknown',
      presentedSessionToken: typeof presented === 'string' ? presented : undefined,
    });
    res.cookie(this.config.sessionCookieName, result.sessionToken, {
      httpOnly: true, // not readable from JavaScript (XSS cannot steal it)
      secure: this.config.cookieSecure, // HTTPS only (except localhost)
      sameSite: 'lax', // not sent on cross-site POSTs (CSRF layer 1)
      path: '/',
      expires: result.sessionExpiresAt,
    });
    return result.mfa ? { user: result.user, mfa: result.mfa } : { user: result.user };
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies[this.config.sessionCookieName] as string);
    res.clearCookie(this.config.sessionCookieName, {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
    });
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: AuthenticatedUser) {
    return { user: await this.identity.getUserSummary(user.userId) };
  }
}
