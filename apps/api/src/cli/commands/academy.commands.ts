import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ContentValidationError } from '../../modules/academy/content/content-loader.js';
import { PublishService } from '../../modules/academy/services/publish.service.js';
import { PublishRunService } from '../../modules/academy/services/publish-run.service.js';
import { summarise, triggerFromEnv } from '../../modules/academy/domain/publish-run.js';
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
  summary: '[dev-only: CI publishes on merge to main, ADR-0022] Validate Academy content and publish it as immutable versions (idempotent)',
  usage: 'publish-content [--dir <path>] [--dry-run]',
  async run({ app, options }) {
    const dir = typeof options.dir === 'string' ? path.resolve(options.dir) : defaultContentDir();
    const service = app.get(PublishService);
    try {
      if (options['dry-run']) {
        const content = await service.validate(dir);
        // Recorded only when the database answers quickly; a dry run never needs one (CI pull requests have none).
        const recorded = await app.get(PublishRunService).recordDryRun({
          ...triggerFromEnv(process.env), gitSha: currentGitSha(),
          summary: { paths: content.paths.length, courses_unchanged: content.courses.size },
        });
        console.log(`Content is valid (${content.paths.length} path(s), ${content.courses.size} course(s)). No content was written${recorded ? ' (dry run recorded)' : ''}.`);
        return;
      }
      // The content directory is the complete source of truth: anything no longer in it is retired (kept, hidden).
      const report = await service.publishRecorded(dir, { gitSha: currentGitSha(), ...triggerFromEnv(process.env), retireMissing: true });
      for (const c of report.courses) {
        console.log(`course ${c.slug}: version ${c.courseVersion}`);
        for (const l of c.lessonsCreated) console.log(`  + lesson ${l}: new version`);
        for (const l of c.lessonsUnchanged) console.log(`  = lesson ${l}: unchanged`);
      }
      for (const p of report.paths) console.log(`path ${p}: upserted`);
      for (const g of report.guides) console.log(`guide ${g}: new version`);
      for (const p of report.retired.paths) console.log(`path ${p}: retired (no longer in content)`);
      for (const c of report.retired.courses) console.log(`course ${c}: retired (no longer in content)`);
      console.log(`Run recorded: ${JSON.stringify(summarise(report))}`);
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

import { CapstoneService } from '../../modules/academy/services/capstone.service.js';

export const seedCapstone: CliCommand = {
  name: 'seed-capstone',
  summary: '[dev-only fallback: publish-content already seeds capstones from capstone.yaml] Create/update the pilot capstone definition for a path',
  usage: 'seed-capstone [--path build-with-ai]',
  async run({ app, options }) {
    const path = typeof options.path === 'string' ? options.path : 'build-with-ai';
    const def = await app.get(CapstoneService).seedPilotDefinition(path);
    console.log(`Capstone "${def.slug}" ready.`);
  },
};

export const listSubmissions: CliCommand = {
  name: 'list-submissions',
  summary: 'List capstone submissions awaiting review',
  usage: 'list-submissions',
  async run({ app }) {
    const rows = await app.get(CapstoneService).pendingSubmissions();
    if (rows.length === 0) return console.log('Nothing awaiting review.');
    for (const r of rows) console.log(`${r.submissionId}  [stage ${r.stage} ${r.stageKey} v${r.version}] ${r.project}\n  links: ${JSON.stringify(r.links)}\n  notes: ${r.notes}\n`);
  },
};

export const reviewSubmission: CliCommand = {
  name: 'review-submission',
  summary: 'Review a capstone submission: accept, or request a revision',
  usage: `review-submission --id <submissionId> --decision <accepted|revision_requested> --scores '{"design_judgement":3}' --feedback "..."  (scores 1-4 per rubric dimension)`,
  async run({ app, options }) {
    const ctx = { app, options };
    let scores: unknown;
    try { scores = JSON.parse(requireOption(ctx, 'scores')); } catch { throw new CliUsageError('--scores must be valid JSON'); }
    const review = await app.get(CapstoneService).review({
      submissionId: requireOption(ctx, 'id'), decision: requireOption(ctx, 'decision'), scores,
      feedback: requireOption(ctx, 'feedback'), reviewer: `cli:${process.env.USER ?? 'unknown'}`,
    });
    console.log(`Recorded review ${review.id}: ${review.decision}.`);
  },
};

import { AccessRequestService } from '../../modules/academy/services/access-request.service.js';

export const listAccessRequests: CliCommand = {
  name: 'list-access-requests',
  summary: 'List stored access requests (newest first)',
  usage: 'list-access-requests',
  async run({ app }) {
    const rows = await app.get(AccessRequestService).list();
    if (rows.length === 0) return console.log('No access requests.');
    for (const r of rows) console.log(`${r.createdAt.toISOString()}  ${r.name} <${r.email}>  course=${r.courseSlug ?? '-'}  ${r.experienceLevel}, ${r.hoursPerWeek} h/week, ${r.device}\n  ${r.motivation}\n`);
  },
};

export const exportAccessRequests: CliCommand = {
  name: 'export-access-requests',
  summary: 'Print access requests as CSV (the IP hash is never exported)',
  usage: 'export-access-requests > requests.csv',
  async run({ app }) {
    process.stdout.write(await app.get(AccessRequestService).exportCsv());
  },
};

export const recordDefense: CliCommand = {
  name: 'record-defense',
  summary: 'Record a capstone defence (live or recorded)',
  usage: `record-defense --project <projectId> --format <live|recorded> [--recording <https url>] --questions '["Why...?"]' --change-task "..." --outcome <passed|revisit> [--notes "..."]`,
  async run({ app, options }) {
    const ctx = { app, options };
    let questions: unknown;
    try { questions = JSON.parse(requireOption(ctx, 'questions')); } catch { throw new CliUsageError('--questions must be a JSON array of strings'); }
    if (!Array.isArray(questions) || questions.some((q) => typeof q !== 'string')) throw new CliUsageError('--questions must be a JSON array of strings');
    const d = await app.get(CapstoneService).recordDefense({
      projectId: requireOption(ctx, 'project'), format: requireOption(ctx, 'format'), recordingUrl: typeof options.recording === 'string' ? options.recording : undefined,
      questions: questions as string[], changeTaskResult: requireOption(ctx, 'change-task'), outcome: requireOption(ctx, 'outcome'),
      notes: typeof options.notes === 'string' ? options.notes : undefined, reviewer: `cli:${process.env.USER ?? 'unknown'}`,
    });
    console.log(`Recorded defence ${d.id}: ${d.outcome}.`);
  },
};
