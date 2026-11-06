import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';

export class DecisionRecordDto {
  @IsString() @MinLength(3) @MaxLength(120) title!: string;
  @IsString() @MinLength(1) @MaxLength(4000) context!: string;
  @IsString() @MinLength(1) @MaxLength(4000) options!: string;
  @IsString() @MinLength(1) @MaxLength(4000) decision!: string;
  @IsString() @MinLength(1) @MaxLength(4000) consequences!: string;
}
export class AiDisclosureDto {
  @IsString() @MinLength(1) @MaxLength(2000) toolsUsed!: string;
  @IsString() @MinLength(1) @MaxLength(2000) usedFor!: string;
  @IsString() @MinLength(1) @MaxLength(2000) verified!: string;
}
export class PortfolioItemDto {
  @IsIn(['capstone_project', 'decision_record', 'milestone_review']) kind!: 'capstone_project' | 'decision_record' | 'milestone_review';
  @IsUUID() refId!: string;
}
export class PortfolioDto {
  @IsString() @Matches(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, { message: 'use 3-40 lowercase letters, numbers and hyphens' }) slug!: string;
  @IsString() @MaxLength(120) headline!: string;
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => PortfolioItemDto) items!: PortfolioItemDto[];
}
export class ConsentDto {
  /** Must be literally `true`: the learner has read what becomes public. */
  @IsIn([true]) confirm!: true;
}
