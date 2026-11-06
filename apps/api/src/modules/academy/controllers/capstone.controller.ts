import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsArray, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, SessionGuard, type AuthenticatedUser } from '../../identity/index.js';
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

  @Get(':slug/milestones/:stage')
  history(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('stage', ParseIntPipe) stage: number) {
    return this.capstone.history(u.userId, slug, stage);
  }

  @Post(':slug/milestones/:stage/submissions')
  submit(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string, @Param('stage', ParseIntPipe) stage: number, @Body() body: SubmitMilestoneDto) {
    return this.capstone.submit(u.userId, slug, stage, body);
  }
}
