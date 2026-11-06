import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ContentValidationError } from '../../modules/academy/content/content-loader.js';
import { PublishService } from '../../modules/academy/services/publish.service.js';
import type { CliCommand } from '../types.js';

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
