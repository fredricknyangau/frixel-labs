import { Body, Controller, Get, HttpCode, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { ContentWorkspaceService } from '../../academy/index.js';
import { CurrentUser, PermissionsGuard, RequirePermissions, SessionGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { ReasonDto } from '../dto/onboarding.dto.js';

class SaveContentFileDto extends ReasonDto {
  @IsString() @MinLength(1) @MaxLength(240) path!: string;
  @IsString() @MaxLength(524_288) content!: string;
}

/**
 * Git-backed Academy Markdown/YAML editor API (Option A). Reads and writes directly to
 * `content/academy/` with full Zod validation and audit logging so Git remains the source of truth.
 */
@Controller({ path: 'admin/academy/content', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminContentEditorController {
  constructor(private readonly workspace: ContentWorkspaceService) {}

  @Get('files')
  @RequirePermissions('academy.catalogue:read')
  listFiles() {
    return this.workspace.listFiles();
  }

  @Get('file')
  @RequirePermissions('academy.catalogue:read')
  readFile(@Query('path') relPath = '') {
    return this.workspace.readFile(relPath);
  }

  @Put('file')
  @RequirePermissions('academy.access:write')
  @HttpCode(200)
  saveFile(@Body() body: SaveContentFileDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    return this.workspace.saveFile(auditContextFor(req, auth), body.path, body.content, body.reason);
  }

  @Post('file')
  @RequirePermissions('academy.access:write')
  @HttpCode(201)
  createFile(@Body() body: SaveContentFileDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    return this.workspace.createFile(auditContextFor(req, auth), body.path, body.content, body.reason);
  }

  @Post('publish')
  @RequirePermissions('academy.access:write')
  @HttpCode(200)
  publish(@CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    return this.workspace.publishNow(auditContextFor(req, auth));
  }
}
