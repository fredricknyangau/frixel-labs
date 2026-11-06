import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { IsArray, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, SessionGuard, type AuthenticatedUser } from '../../identity/index.js';
import { AiDisclosureDto, DecisionRecordDto } from '../dto/capstone-v2.dto.js';
import { CapstoneService } from '../services/capstone.service.js';

class CreateProjectDto {
  @IsString() @MinLength(3) @MaxLength(120) title!: string;
  @IsString() @MinLength(10) @MaxLength(2000) summary!: string;
}
class SubmitMilestoneDto {
  /** Shape (https URLs, max 5) is validated in domain/capstone.ts. */
  @IsArray() links!: unknown[];
  @IsString() @MaxLength(4000) notes!: string;
}

@Controller({ path: 'learn/capstone', version: '1' })
@UseGuards(SessionGuard)
export class CapstoneController {
  constructor(private readonly capstone: CapstoneService) {}

  @Get(':slug')
  get(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string) {
    return this.capstone.get(u.userId, slug);
  }

  @Post(':slug/project')
  @HttpCode(200)
  create(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Body() body: CreateProjectDto) {
    return this.capstone.createProject(u.userId, slug, body);
  }

  // ---- v2: decision records, AI-use disclosure, defence results ----
  @Get(':slug/decision-records')
  records(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string) { return this.capstone.decisionRecords(u.userId, slug); }

  @Post(':slug/decision-records')
  newRecord(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Body() body: DecisionRecordDto) { return this.capstone.createDecisionRecord(u.userId, slug, body); }

  @Put(':slug/decision-records/:id')
  reviseRecord(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: DecisionRecordDto) { return this.capstone.reviseDecisionRecord(u.userId, slug, id, body); }

  @Get(':slug/decision-records/:id/history')
  recordHistory(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('id', new ParseUUIDPipe()) id: string) { return this.capstone.decisionRecordHistory(u.userId, slug, id); }

  @Get(':slug/ai-disclosure')
  disclosure(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string) { return this.capstone.aiDisclosure(u.userId, slug); }

  @Put(':slug/ai-disclosure')
  putDisclosure(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Body() body: AiDisclosureDto) { return this.capstone.putAiDisclosure(u.userId, slug, body); }

  @Get(':slug/defenses')
  defenses(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string) { return this.capstone.defenses(u.userId, slug); }

  @Get(':slug/milestones/:stage')
  history(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('stage', ParseIntPipe) stage: number) {
    return this.capstone.history(u.userId, slug, stage);
  }

  @Post(':slug/milestones/:stage/submissions')
  submit(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('stage', ParseIntPipe) stage: number, @Body() body: SubmitMilestoneDto) {
    return this.capstone.submit(u.userId, slug, stage, body);
  }
}
