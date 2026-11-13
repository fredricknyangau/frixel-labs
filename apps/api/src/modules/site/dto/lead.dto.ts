import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { LEAD_STAGES, type LeadStage } from '../domain/lead.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Mirrors the contact form's rules (apps/web features/contact-form.tsx). */
export class LeadDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @Transform(trim) @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(120) organisation?: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(2000) building!: string;
  @IsIn(LEAD_STAGES) stage!: LeadStage;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(2000) need!: string;
  /** The ?engagement= slug. */
  @IsOptional() @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(60) context?: string;
  @IsBoolean() consent!: boolean;
  /** Honeypot. Hidden in the form; bots fill it. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}
