import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsObject, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class SubmissionsQueryDto {
  @IsOptional() @IsIn(['pending', 'reviewed']) status?: 'pending' | 'reviewed';
}

export class ReviewSubmissionDto {
  @IsIn(['accepted', 'revision_requested']) decision!: 'accepted' | 'revision_requested';
  /** { [rubricDimension]: 1..4 }; validated by the capstone domain rules. */
  @IsObject() scores!: Record<string, number>;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) feedback!: string;
}

export class RecordDefenseDto {
  @IsIn(['live', 'recorded']) format!: 'live' | 'recorded';
  @IsOptional() @IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(500) recordingUrl?: string;
  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(500, { each: true }) questions!: string[];
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) changeTaskResult!: string;
  @IsIn(['passed', 'revisit']) outcome!: 'passed' | 'revisit';
  @IsOptional() @IsString() @MaxLength(2000) remarks?: string;
}
