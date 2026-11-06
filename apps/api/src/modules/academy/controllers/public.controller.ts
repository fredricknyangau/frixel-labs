import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccessRequestDto } from '../dto/access-request.dto.js';
import { AccessRequestService } from '../services/access-request.service.js';
import { OutcomesService } from '../services/outcomes.service.js';
import { PortfolioService } from '../services/portfolio.service.js';

/** Public (no session) Academy endpoints. State-changing ones still pass the global CSRF guard (Origin + custom header). */
@Controller({ path: 'academy', version: '1' })
export class PublicController {
  constructor(private readonly requests: AccessRequestService, private readonly outcomes: OutcomesService, private readonly portfolios: PortfolioService) {}

  @Post('access-requests')
  @HttpCode(202)
  submit(@Body() body: AccessRequestDto, @Req() req: Request) {
    return this.requests.submit(body, req.ip ?? 'unknown');
  }

  @Get('outcomes')
  getOutcomes() { return this.outcomes.get(); }

  /** 404 unless the portfolio is public and not revoked. */
  @Get('portfolios/:slug')
  portfolio(@Param('slug') slug: string) { return this.portfolios.publicView(slug); }
}
