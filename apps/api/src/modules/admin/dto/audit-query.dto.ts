import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

/** Query string of GET /admin/audit. Strings only; the controller parses limit/dates. */
export class AuditQueryDto {
  @IsOptional() @IsUUID() actor?: string;
  @IsOptional() @IsString() @MaxLength(80) action?: string;
  @IsOptional() @IsIn(['academy', 'platform']) area?: 'academy' | 'platform';
  @IsOptional() @IsString() @MaxLength(60) targetType?: string;
  @IsOptional() @IsString() @MaxLength(80) targetId?: string;
  @IsOptional() @IsISO8601() from?: string;
  @IsOptional() @IsISO8601() to?: string;
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-200' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}
