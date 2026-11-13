import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { LeadDto } from '../dto/lead.dto.js';
import { LeadsService } from '../services/leads.service.js';

/** Public (no session). Still passes the global CSRF guard (Origin + custom header). */
@Controller({ path: 'site', version: '1' })
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post('leads')
  @HttpCode(202)
  submit(@Body() body: LeadDto, @Req() req: Request) {
    return this.leads.submit(body, req.ip ?? 'unknown');
  }
}
