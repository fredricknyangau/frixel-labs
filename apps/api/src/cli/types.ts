import type { INestApplicationContext } from '@nestjs/common';

export interface CliContext {
  app: INestApplicationContext;
  /** Parsed `--flag value` options (strings) and boolean switches. */
  options: Record<string, string | boolean | undefined>;
}

export interface CliCommand {
  name: string;
  summary: string;
  usage: string;
  /** Commands that need no database / Nest context (for example migrate-status). */
  needsApp?: boolean;
  run(context: CliContext): Promise<void>;
}

export class CliUsageError extends Error {}

export function requireOption(context: CliContext, name: string): string {
  const value = context.options[name];
  if (typeof value !== 'string' || value.length === 0) throw new CliUsageError(`Missing required option --${name}`);
  return value;
}
