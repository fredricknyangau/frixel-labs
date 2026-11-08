import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class BeginEnrolDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class TotpCodeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code!: string;
}

export class VerifyMfaDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  recoveryCode?: string;
}
