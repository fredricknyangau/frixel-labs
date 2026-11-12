import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { AuditService } from '../../platform/index.js';
import { safeErrorMessage, STALE_RUNNING_MINUTES, type PublishSummary } from '../domain/publish-run.js';

export interface PublishRunView {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  trigger: string;
  actor: string;
  gitSha: string | null;
  summary: unknown;
  error: string | null;
}

export interface ContentStatus {
  live: { gitSha: string | null; finishedAt: string; runId: string } | null;
  latestRun: { id: string; status: string; startedAt: string; gitSha: string | null; error: string | null } | null;
  staleRunning: boolean;
}

/** Publish run history (ADR-0022): written by publish-content, read by the admin Content page. */
@Injectable()
export class PublishRunService {
  private readonly log = new Logger(PublishRunService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async start(input: { trigger: 'ci' | 'cli'; actor: string; gitSha?: string }): Promise<string> {
    const row = await this.prisma.publishRun.create({ data: { status: 'running', trigger: input.trigger, actor: input.actor, gitSha: input.gitSha ?? null } });
    return row.id;
  }

  /** Marks the run succeeded and writes the system audit row (actor null) in one transaction. */
  async succeed(id: string, summary: PublishSummary): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const run = await tx.publishRun.update({ where: { id }, data: { status: 'succeeded', finishedAt: new Date(), summary: { ...summary } } });
      await this.audit.record(tx, {
        actor: null,
        action: 'academy.content.published',
        targetType: 'publish_run',
        targetId: id,
        after: { trigger: run.trigger, git_sha: run.gitSha, ...summary },
      });
    });
  }

  /** Best effort: a failure to record a failure must not hide the original error. */
  async fail(id: string, error: unknown): Promise<void> {
    try {
      await this.prisma.publishRun.update({ where: { id }, data: { status: 'failed', finishedAt: new Date(), error: safeErrorMessage(error) } });
    } catch (e) {
      this.log.error(`could not record the failed publish run ${id}: ${(e as Error).message}`);
    }
  }

  /** A dry run is recorded only when the database answers within a few seconds; it never throws. */
  async recordDryRun(input: { trigger: 'ci' | 'cli'; actor: string; gitSha?: string; summary: Partial<PublishSummary> }): Promise<boolean> {
    const attempt = this.prisma.publishRun
      .create({ data: { status: 'dry_run', trigger: input.trigger, actor: input.actor, gitSha: input.gitSha ?? null, finishedAt: new Date(), summary: { ...input.summary } } })
      .then(() => true);
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000).unref());
    try {
      return await Promise.race([attempt, timeout]);
    } catch {
      return false;
    }
  }

  async list(opts: { limit: number; cursor?: string }): Promise<{ items: PublishRunView[]; nextCursor: string | null }> {
    const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
    const rows = await this.prisma.$queryRaw<(Omit<PublishRunView, 'startedAt'> & { started_iso: string; finished_iso: string | null })[]>`
      SELECT id::text, to_char(started_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS started_iso,
             to_char(finished_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS finished_iso,
             status, trigger, actor, git_sha AS "gitSha", summary, error
      FROM academy.publish_runs
      WHERE (${cursor?.t ?? null}::timestamptz IS NULL OR (started_at, id) < (${cursor?.t ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      ORDER BY started_at DESC, id DESC
      LIMIT ${opts.limit + 1}`;
    const page = rows.slice(0, opts.limit);
    const last = page[page.length - 1];
    return {
      items: page.map((r) => ({ id: r.id, startedAt: r.started_iso, finishedAt: r.finished_iso, status: r.status, trigger: r.trigger, actor: r.actor, gitSha: r.gitSha, summary: r.summary, error: r.error })),
      nextCursor: rows.length > opts.limit && last ? encodeCursor(last.started_iso, last.id) : null,
    };
  }

  async contentStatus(): Promise<ContentStatus> {
    const [live, latest, stale] = await Promise.all([
      this.prisma.publishRun.findFirst({ where: { status: 'succeeded' }, orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }] }),
      this.prisma.publishRun.findFirst({ where: { status: { not: 'dry_run' } }, orderBy: [{ startedAt: 'desc' }, { id: 'desc' }] }),
      this.prisma.publishRun.count({ where: { status: 'running', startedAt: { lt: new Date(Date.now() - STALE_RUNNING_MINUTES * 60_000) } } }),
    ]);
    return {
      live: live && { gitSha: live.gitSha, finishedAt: (live.finishedAt ?? live.startedAt).toISOString(), runId: live.id },
      latestRun: latest && { id: latest.id, status: latest.status, startedAt: latest.startedAt.toISOString(), gitSha: latest.gitSha, error: latest.error },
      staleRunning: stale > 0,
    };
  }
}
