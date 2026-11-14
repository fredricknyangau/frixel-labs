import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { CliModule } from './cli.module.js';
import { exportAccessRequests, grantAccess, listAccessRequests, listSubmissions, recordDefense, publishContent, reviewSubmission, revokeAccess, seedCapstone } from './commands/academy.commands.js';
import { createInvite, issueStaffEnrolment, listUsers } from './commands/identity.commands.js';
import { migrateStatus } from './commands/migrate-status.command.js';
import { resetDatabase } from './commands/reset-database.command.js';
import { CliUsageError, type CliCommand } from './types.js';

/**
 * Operator CLI: local development and emergencies only. Day-to-day jobs are done in the admin console.
 *   npm run build && npm run cli -- <command> [--option value]
 */
const commands: CliCommand[] = [migrateStatus, publishContent, grantAccess, revokeAccess, seedCapstone, listSubmissions, reviewSubmission, createInvite, listUsers, issueStaffEnrolment, listAccessRequests, exportAccessRequests, recordDefense, resetDatabase];

function help(): void {
  console.log('Frixel API operator CLI (local development and emergencies; use the admin console for day-to-day jobs)\n\nUsage: npm run cli -- <command> [options]\n');
  for (const c of commands) console.log(`  ${c.name.padEnd(18)} ${c.summary}\n  ${' '.repeat(18)} ${c.usage}`);
}

/** `--key value` pairs and bare `--switch` flags. Deliberately tiny: no dependency needed. */
function parseOptions(args: string[]): Record<string, string | boolean> {
  const options: Record<string, string | boolean> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (!arg.startsWith('--')) throw new CliUsageError(`Unexpected argument: ${arg}`);
    const key = arg.slice(2);
    const next = args[i + 1];
    if (next === undefined || next.startsWith('--')) options[key] = true;
    else {
      options[key] = next;
      i++;
    }
  }
  return options;
}

async function main(): Promise<number> {
  const [name, ...rest] = process.argv.slice(2);
  if (!name || name === '--help' || name === 'help') {
    help();
    return 0;
  }
  const command = commands.find((c) => c.name === name);
  if (!command) {
    console.error(`Unknown command: ${name}\n`);
    help();
    return 2;
  }

  let options: Record<string, string | boolean>;
  try {
    options = parseOptions(rest);
  } catch (error) {
    console.error(`${(error as Error).message}\nUsage: ${command.usage}`);
    return 2;
  }

  // Only the errors/warnings of Nest itself; the CLI prints its own output.
  const app = command.needsApp === false ? undefined : await NestFactory.createApplicationContext(CliModule, { logger: ['error', 'warn'] });
  try {
    await command.run({ app: app as never, options });
    return 0;
  } catch (error) {
    if (error instanceof CliUsageError) {
      console.error(`${error.message}\nUsage: ${command.usage}`);
      return 2;
    }
    console.error(error instanceof Error ? error.message : error);
    return 1;
  } finally {
    await app?.close();
  }
}

process.exitCode = await main();
