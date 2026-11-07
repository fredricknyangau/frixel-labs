import { Body, Controller, Get, HttpCode, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionGuard, type AuthenticatedUser } from '../../identity/index.js';
import { ConsentDto, PortfolioDto } from '../dto/capstone-v2.dto.js';
import { PortfolioService } from '../services/portfolio.service.js';

/** The learner's own portfolio editor. The public read is in PublicController. */
@Controller({ path: 'academy/me/portfolio', version: '1' })
@UseGuards(SessionGuard)
export class PortfolioController {
  constructor(private readonly portfolios: PortfolioService) {}
  @Get() mine(@CurrentUser() u: AuthenticatedUser) { return this.portfolios.mine(u.userId); }
  @Put() save(@CurrentUser() u: AuthenticatedUser, @Body() b: PortfolioDto) { return this.portfolios.save(u.userId, b); }
  @Post('consent') @HttpCode(200) consent(@CurrentUser() u: AuthenticatedUser, @Body() _b: ConsentDto) { return this.portfolios.consent(u.userId); }
  @Post('revoke') @HttpCode(200) revoke(@CurrentUser() u: AuthenticatedUser) { return this.portfolios.revoke(u.userId); }
}
