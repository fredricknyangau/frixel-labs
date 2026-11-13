import { execFileSync } from 'node:child_process';
import type { CliCommand } from '../types.js';

export const migrateStatus: CliCommand = {
  name: 'migrate-status',
  summary: '[dev-only] Show which migrations are applied (wraps `prisma migrate status`)',
  usage: 'migrate-status',
  needsApp: false,
  async run() {
    // Requires the Prisma CLI (a devDependency): run this from a dev checkout
    // or the `migrate` Docker stage, not from the slim runtime image.
    execFileSync('npx', ['--no-install', 'prisma', 'migrate', 'status'], { stdio: 'inherit' });
  },
};
