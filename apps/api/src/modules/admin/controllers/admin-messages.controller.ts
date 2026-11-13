import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CurrentUser, PermissionsGuard, RequirePermissions, SessionGuard, StaffThrottlerGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { MessagesAdminService } from '../../platform/index.js';
import { auditContextFor } from '../audit-context.js';
import { MessagesQueryDto, TestMessageDto } from '../dto/onboarding.dto.js';

/**
 * The outbox as staff see it (ADR-0023). Responses never carry a payload or a full address: only the kind, the
 * masked recipient, status, attempts and the provider error code.
 */
@Controller({ path: 'admin/messages', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminMessagesController {
  constructor(private readonly messages: MessagesAdminService) {}

  @Get()
  @RequirePermissions('platform.messages:read')
  async list(@Query() q: MessagesQueryDto) {
    const [page, counts] = await Promise.all([
      this.messages.list({ status: q.status ?? 'all', limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor }),
      this.messages.counts(),
    ]);
    return {
      items: page.items.map((m) => ({
        id: m.id, kind: m.kind, channel: m.channel, recipient: m.recipient, status: m.status, attempts: m.attempts,
        last_error: m.lastError, created_at: m.createdAt, sent_at: m.sentAt,
      })),
      next_cursor: page.nextCursor,
      counts,
    };
  }

  /** Declared before `:id/retry` so `test` is never read as an id. 5 per 10 minutes per staff user. */
  @Post('test')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @RequirePermissions('platform.messages:write')
  @HttpCode(200)
  async test(@Body() body: TestMessageDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    const result = await this.messages.sendTest(auditContextFor(req, auth), body.channel);
    return { channel: body.channel, status: result.status, error: result.error };
  }

  @Post(':id/retry')
  @RequirePermissions('platform.messages:write')
  @HttpCode(204)
  async retry(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.messages.retry(auditContextFor(req, auth), id);
  }
}
