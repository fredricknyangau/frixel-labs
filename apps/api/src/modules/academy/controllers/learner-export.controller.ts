import { Controller, Get, Header, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser, SessionGuard, StaffThrottlerGuard, type AuthenticatedUser } from '../../identity/index.js';
import { DataRightsService } from '../services/data-rights.service.js';

/**
 * The learner downloads their OWN data, private categories included (ADR-0017 amended by ADR-0022). The user id comes
 * from the session, never from the request. Throttled per user (the guard keys on the signed-in user, despite its name)
 * and audited with counts only. There is no learner-app button yet; this is the endpoint.
 */
@Controller({ path: 'academy/me/export', version: '1' })
@UseGuards(SessionGuard, StaffThrottlerGuard)
export class LearnerExportController {
  constructor(private readonly rights: DataRightsService) {}

  @Get()
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @Header('Cache-Control', 'no-store')
  async download(@CurrentUser() user: AuthenticatedUser, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Content-Disposition', `attachment; filename="frixel-my-data-${new Date().toISOString().slice(0, 10)}.json"`);
    return this.rights.exportForOwner(user.userId);
  }
}
