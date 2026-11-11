import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { windowBounds, zeroFill, type DayRow, type WindowBounds } from '../../platform/index.js';

/**
 * Read-only aggregates for the admin home and funnel (Admin v2, ADR-0017).
 *
 * ADR-0017: this service reads ONLY enrolment, request/decision, milestone and lesson PROGRESS data, never the
 * learner-private study tables (a source-scan test enforces that). It reads no Identity tables: the link from an invite
 * to a learner is `enrolments.granted_by = 'invite:<invite id>'`, written by the invite-accepted handler.
 * Every statement is a tagged template: all values are bound parameters.
 */
export interface QueueStat {
  count: number;
  oldest: Date | null;
}
export interface PilotQueues {
  pendingRequests: QueueStat;
  submissionsAwaiting: QueueStat;
  defensesToRecord: QueueStat;
}
export interface PilotTile {
  key: 'active_learners' | 'lessons_completed' | 'median_hours_to_decision';
  value: number;
  prior: number | null;
  series: number[];
  unit: 'count' | 'hours';
}
export interface FunnelStep {
  key: 'requested' | 'approved' | 'accepted_invite' | 'finished_lesson_1' | 'active_7d';
  count: number;
}

export const FUNNEL_WINDOW_DAYS = 30;

@Injectable()
export class PilotMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Work waiting on staff: counts and the oldest waiting item (for "Oldest waiting 2 days"). */
  async queues(): Promise<PilotQueues> {
    const [row] = await this.prisma.$queryRaw<
      { pending: number; pending_oldest: Date | null; awaiting: number; awaiting_oldest: Date | null; defenses: number; defenses_oldest: Date | null }[]
    >`
      SELECT
        (SELECT count(*) FROM academy.access_requests r
          WHERE NOT EXISTS (SELECT 1 FROM academy.access_request_decisions d WHERE d.request_id = r.id))::int AS pending,
        (SELECT min(r.created_at) FROM academy.access_requests r
          WHERE NOT EXISTS (SELECT 1 FROM academy.access_request_decisions d WHERE d.request_id = r.id)) AS pending_oldest,
        (SELECT count(*) FROM academy.milestone_submissions s JOIN academy.milestones m ON m.id = s.milestone_id
          WHERE m.status = 'submitted' AND NOT EXISTS (SELECT 1 FROM academy.reviews rv WHERE rv.submission_id = s.id))::int AS awaiting,
        (SELECT min(s.created_at) FROM academy.milestone_submissions s JOIN academy.milestones m ON m.id = s.milestone_id
          WHERE m.status = 'submitted' AND NOT EXISTS (SELECT 1 FROM academy.reviews rv WHERE rv.submission_id = s.id)) AS awaiting_oldest,
        (SELECT count(*) FROM academy.learner_projects p
          WHERE NOT EXISTS (SELECT 1 FROM academy.capstone_defenses c WHERE c.project_id = p.id)
            AND (SELECT count(*) FROM academy.milestones m WHERE m.project_id = p.id) = 8
            AND NOT EXISTS (SELECT 1 FROM academy.milestones m WHERE m.project_id = p.id AND m.status <> 'accepted'))::int AS defenses,
        (SELECT min(p.created_at) FROM academy.learner_projects p
          WHERE NOT EXISTS (SELECT 1 FROM academy.capstone_defenses c WHERE c.project_id = p.id)
            AND (SELECT count(*) FROM academy.milestones m WHERE m.project_id = p.id) = 8
            AND NOT EXISTS (SELECT 1 FROM academy.milestones m WHERE m.project_id = p.id AND m.status <> 'accepted')) AS defenses_oldest
    `;
    return {
      pendingRequests: { count: row?.pending ?? 0, oldest: row?.pending_oldest ?? null },
      submissionsAwaiting: { count: row?.awaiting ?? 0, oldest: row?.awaiting_oldest ?? null },
      defensesToRecord: { count: row?.defenses ?? 0, oldest: row?.defenses_oldest ?? null },
    };
  }

  /**
   * The three Academy tiles for the 7 Nairobi days ending today, with the previous 7 days as `prior`.
   * Learner activity = lesson progress events only (ADR-0017). Series are zero-filled, oldest first.
   */
  async tiles(now = new Date()): Promise<{ bounds: WindowBounds; tiles: PilotTile[] }> {
    const b = windowBounds(now);
    const [daily, windows, dec, decWindows] = await Promise.all([
      this.prisma.$queryRaw<{ day: string; active: number; completed: number }[]>`
        SELECT to_char(occurred_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS day,
               count(DISTINCT user_id)::int AS active,
               (count(*) FILTER (WHERE type = 'completed'))::int AS completed
          FROM academy.progress_events
         WHERE occurred_at >= ${b.priorStart}::timestamptz AND occurred_at < ${b.end}::timestamptz
         GROUP BY 1`,
      this.prisma.$queryRaw<{ active_cur: number; active_prior: number; done_cur: number; done_prior: number }[]>`
        SELECT (count(DISTINCT user_id) FILTER (WHERE occurred_at >= ${b.start}::timestamptz))::int AS active_cur,
               (count(DISTINCT user_id) FILTER (WHERE occurred_at <  ${b.start}::timestamptz))::int AS active_prior,
               (count(*) FILTER (WHERE type = 'completed' AND occurred_at >= ${b.start}::timestamptz))::int AS done_cur,
               (count(*) FILTER (WHERE type = 'completed' AND occurred_at <  ${b.start}::timestamptz))::int AS done_prior
          FROM academy.progress_events
         WHERE occurred_at >= ${b.priorStart}::timestamptz AND occurred_at < ${b.end}::timestamptz`,
      this.prisma.$queryRaw<{ day: string; hours: number }[]>`
        SELECT to_char(d.decided_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS day,
               round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (d.decided_at - r.created_at)) / 3600))::numeric, 1)::float8 AS hours
          FROM academy.access_request_decisions d
          JOIN academy.access_requests r ON r.id = d.request_id
         WHERE d.decided_at >= ${b.priorStart}::timestamptz AND d.decided_at < ${b.end}::timestamptz
         GROUP BY 1`,
      this.prisma.$queryRaw<{ cur: number | null; prior: number | null }[]>`
        SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (d.decided_at - r.created_at)) / 3600)
                       FILTER (WHERE d.decided_at >= ${b.start}::timestamptz))::numeric, 1)::float8 AS cur,
               round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (d.decided_at - r.created_at)) / 3600)
                       FILTER (WHERE d.decided_at <  ${b.start}::timestamptz))::numeric, 1)::float8 AS prior
          FROM academy.access_request_decisions d
          JOIN academy.access_requests r ON r.id = d.request_id
         WHERE d.decided_at >= ${b.priorStart}::timestamptz AND d.decided_at < ${b.end}::timestamptz`,
    ]);
    const w = windows[0];
    const cur = (rows: DayRow[]) => zeroFill(rows, b.keys).slice(7);
    const dailyOf = (pick: (r: (typeof daily)[number]) => number): DayRow[] => daily.map((r) => ({ day: r.day, n: pick(r) }));
    return {
      bounds: b,
      tiles: [
        { key: 'active_learners', value: w?.active_cur ?? 0, prior: w?.active_prior ?? 0, series: cur(dailyOf((r) => r.active)), unit: 'count' },
        { key: 'lessons_completed', value: w?.done_cur ?? 0, prior: w?.done_prior ?? 0, series: cur(dailyOf((r) => r.completed)), unit: 'count' },
        {
          key: 'median_hours_to_decision',
          value: decWindows[0]?.cur ?? 0,
          prior: decWindows[0]?.prior ?? null, // null = nothing was decided in the prior window
          series: cur(dec.map((r) => ({ day: r.day, n: r.hours }))),
          unit: 'hours',
        },
      ],
    };
  }

  /**
   * Cohort funnel: access requests created in the last FUNNEL_WINDOW_DAYS days, followed through approval,
   * invite acceptance (a learner enrolled through that request's invite), a first completed lesson, and any
   * lesson activity in the last 7 days. Steps 3-5 count learners; the last two are subsets of step 3.
   */
  async funnel(now = new Date()): Promise<{ since: Date; steps: FunnelStep[] }> {
    const since = new Date(now.getTime() - FUNNEL_WINDOW_DAYS * 86_400_000);
    const recent = new Date(now.getTime() - 7 * 86_400_000);
    const [row] = await this.prisma.$queryRaw<{ requested: number; approved: number; accepted: number; finished: number; active: number }[]>`
      WITH reqs AS (
        SELECT id FROM academy.access_requests WHERE created_at >= ${since}::timestamptz
      ), appr AS (
        SELECT r.id FROM reqs r JOIN academy.access_request_decisions d ON d.request_id = r.id AND d.decision = 'approved'
      ), acc AS (
        SELECT DISTINCT e.user_id
          FROM appr a
          JOIN academy.invite_course_grants g ON g.request_id = a.id AND g.applied_at IS NOT NULL
          JOIN academy.enrolments e ON e.granted_by = 'invite:' || g.invite_id::text
      )
      SELECT (SELECT count(*) FROM reqs)::int AS requested,
             (SELECT count(*) FROM appr)::int AS approved,
             (SELECT count(*) FROM acc)::int AS accepted,
             (SELECT count(*) FROM acc a WHERE EXISTS (
                SELECT 1 FROM academy.progress_events p WHERE p.user_id = a.user_id AND p.type = 'completed'))::int AS finished,
             (SELECT count(*) FROM acc a WHERE EXISTS (
                SELECT 1 FROM academy.progress_events p WHERE p.user_id = a.user_id AND p.occurred_at >= ${recent}::timestamptz))::int AS active`;
    return {
      since,
      steps: [
        { key: 'requested', count: row?.requested ?? 0 },
        { key: 'approved', count: row?.approved ?? 0 },
        { key: 'accepted_invite', count: row?.accepted ?? 0 },
        { key: 'finished_lesson_1', count: row?.finished ?? 0 },
        { key: 'active_7d', count: row?.active ?? 0 },
      ],
    };
  }
}
