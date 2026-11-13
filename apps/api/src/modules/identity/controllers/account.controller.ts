import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { ChangePasswordDto, UpdateAccountDto } from '../dto/auth.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import { AccountService } from '../services/account.service.js';
import type { AuthenticatedRequest, AuthenticatedUser } from '../types.js';

const ctxOf = (req: AuthenticatedRequest) => ({ ip: req.ip ?? 'unknown', requestId: (req as { id?: unknown }).id as string | undefined });

/**
 * Owner-only account routes (ADR-0024). Transport only. The password route is throttled per IP like login, on top of the
 * per-account lockout inside the service; the others are not (the web app lists sessions on the profile page).
 */
@Controller({ path: 'auth', version: '1' })
@UseGuards(SessionGuard)
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Patch('me')
  async rename(@CurrentUser() user: AuthenticatedUser, @Body() body: UpdateAccountDto) {
    return { user: await this.account.updateDisplayName(user.userId, body.displayName) };
  }

  @Post('password')
  @UseGuards(ThrottlerGuard)
  @HttpCode(204)
  async changePassword(@CurrentUser() user: AuthenticatedUser, @Req() req: AuthenticatedRequest, @Body() body: ChangePasswordDto) {
    await this.account.changePassword(user, ctxOf(req), body);
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.account.listSessions(user);
  }

  @Post('sessions/revoke-others')
  @HttpCode(204)
  async revokeOthers(@CurrentUser() user: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.account.revokeOthers(user, ctxOf(req));
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeOne(@CurrentUser() user: AuthenticatedUser, @Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    await this.account.revokeOne(user, ctxOf(req), id);
  }
}
