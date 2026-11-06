import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** `?limit=&offset=`: every list endpoint is paginated; limit is capped at 100. */
export class PageQueryDto {
  @IsOptional()
  @Type(() => Number) // query strings are text; convert before validating
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}
