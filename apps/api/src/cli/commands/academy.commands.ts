import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ContentValidationError } from '../../modules/academy/content/content-loader.js';
import { PublishService } from '../../modules/academy/services/publish.service.js';
import { InviteService } from '../../modules/identity/services/invite.service.js';
import { AccessAdminService } from '../../modules/academy/services/access-admin.service.js';
import { CliUsageError, requireOption, type CliCommand } from '../types.js';

/** Default: <repo>/content/academy, assuming the CLI runs from apps/api. */
const defaultContentDir = () => path.resolve(process.cwd(), '../../content/academy');

function currentGitSha(): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined; // not a git checkout (for example inside a container): the sha is optional metadata
  }
}

export const publishContent: CliCommand = {
  name: 'publish-content',
  summary: 'Validate Academy content and publish it as immutable versions (idempotent)',
  usage: 'publish-content [--dir <path>] [--dry-run]',
  async run({ app, options }) {
    const dir = typeof options.dir === 'string' ? path.resolve(options.dir) : defaultContentDir();
    const service = app.get(PublishService);
    try {
      if (options['dry-run']) {
        const content = await service.validate(dir);
        console.log(`Content is valid (${content.paths.length} path(s), ${content.courses.size} course(s)). Nothing was written.`);
        return;
      }
      const report = await service.publish(dir, { gitSha: currentGitSha() });
      for (const c of report.courses) {
        console.log(`course ${c.slug}: version ${c.courseVersion}`);
        for (const l of c.lessonsCreated) console.log(`  + lesson ${l}: new version`);
        for (const l of c.lessonsUnchanged) console.log(`  = lesson ${l}: unchanged`);
      }
      for (const p of report.paths) console.log(`path ${p}: upserted`);
    } catch (error) {
      if (error instanceof ContentValidationError) {
        console.error(error.message);
        process.exitCode = 1;
        return;
      }
      throw error;
    }
  },
};

export const grantAccess: CliCommand = {
  name: 'grant-access',
  summary: 'Give a user access to a course (enrolment). Re-granting reactivates a revoked enrolment',
  usage: 'grant-access --email <address> --course <course-slug>',
  async run({ app, options }) {
    const { userId, courseSlug } = await resolveTarget(app, options);
    await app.get(AccessAdminService).grant(userId, courseSlug, `cli:${process.env.USER ?? 'unknown'}`);
    console.log(`Granted access to "${courseSlug}".`);
  },
};

export const revokeAccess: CliCommand = {
  name: 'revoke-access',
  summary: 'Revoke a user\'s access to a course (progress is kept)',
  usage: 'revoke-access --email <address> --course <course-slug>',
  async run({ app, options }) {
    const { userId, courseSlug } = await resolveTarget(app, options);
    const n = await app.get(AccessAdminService).revoke(userId, courseSlug);
    console.log(n > 0 ? `Revoked access to "${courseSlug}".` : 'No active enrolment to revoke.');
  },
};

async function resolveTarget(app: import('@nestjs/common').INestApplicationContext, options: Record<string, string | boolean | undefined>) {
  const email = requireOption({ app, options }, 'email');
  const courseSlug = requireOption({ app, options }, 'course');
  // The CLI is the composition layer: it asks IDENTITY for the user id, then hands only the id to Academy.
  const userId = await app.get(InviteService).findUserIdByEmail(email);
  if (!userId) throw new CliUsageError(`No user with e-mail ${email}`);
  return { userId, courseSlug };
}
