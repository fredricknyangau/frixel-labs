import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { excerpt, rate, resolveWindow, type InsightWindow } from '../domain/insights.js';

export interface LessonInsightView {
  lesson_slug: string;
  title: string;
  module_title: string;
  position: number;
  learners_started: number;
  learners_completed: number;
  completion_rate: number | null;
  median_minutes_to_complete: number | null;
  attempts: number;
  learners_attempted: number;
  pass_rate: number | null;
}

export interface QuestionInsightView {
  lesson_slug: string;
  lesson_title: string;
  question_position: number;
  prompt_excerpt: string;
  answered: number;
  wrong_rate: number;
}

/**
 * Learning signals for staff (ADR-0017, ADR-0022). Sources are ONLY lesson progress, progress events and assessment
 * attempts. Nothing here reads the learner-private study tables, and nothing returns a learner id or an answer:
 * the output is aggregates per lesson or per question. Every statement is a tagged template.
 */
@Injectable()
export class InsightsService {
  constructor(private readonly prisma: PrismaService) {}

  window(from: string | undefined, to: string | undefined): InsightWindow {
    const w = resolveWindow(from, to, new Date());
    if (!w) throw AppError.validation('Invalid date window', { from: ['use YYYY-MM-DD, from <= to, at most 366 days'] });
    return w;
  }

  private async course(slug: string): Promise<{ id: string; title: string }> {
    const rows = await this.prisma.$queryRaw<{ id: string; title: string }[]>`
      SELECT c.id::text AS id, coalesce(
        (SELECT v.title FROM academy.course_versions v WHERE v.course_id = c.id ORDER BY v.version DESC LIMIT 1), c.slug) AS title
      FROM academy.courses c WHERE c.slug = ${slug}`;
    if (!rows[0]) throw AppError.notFound('Course not found');
    return rows[0];
  }

  /**
   * Per lesson, for learners who first opened the lesson inside the window (Nairobi days, inclusive):
   * how many finished it, how long it took, and how the quiz went (attempts made inside the window).
   */
  async lessons(courseSlug: string, window: InsightWindow): Promise<{ course: { slug: string; title: string }; window: InsightWindow; lessons: LessonInsightView[] }> {
    const course = await this.course(courseSlug);
    const rows = await this.prisma.$queryRaw<
      {
        lesson_slug: string; title: string; module_title: string; position: number;
        started: number; completed: number; median_minutes: number | null;
        attempts: number; attempted: number; passed: number;
      }[]
    >`
      WITH bounds AS (
        SELECT (${window.from}::date)::timestamp AT TIME ZONE 'Africa/Nairobi' AS t0,
               ((${window.to}::date) + 1)::timestamp AT TIME ZONE 'Africa/Nairobi' AS t1
      )
      SELECT l.slug AS lesson_slug, l.title, m.title AS module_title, l.position,
        coalesce(p.started, 0)::int AS started, coalesce(p.completed, 0)::int AS completed, p.median_minutes,
        coalesce(a.attempts, 0)::int AS attempts, coalesce(a.attempted, 0)::int AS attempted, coalesce(a.passed, 0)::int AS passed
      FROM academy.lessons l
      JOIN academy.modules m ON m.id = l.module_id
      CROSS JOIN bounds b
      LEFT JOIN LATERAL (
        SELECT count(*) AS started,
               count(lp.first_completed_at) AS completed,
               (percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (lp.first_completed_at - lp.first_viewed_at)) / 60.0)
                 FILTER (WHERE lp.first_completed_at IS NOT NULL))::float8 AS median_minutes
        FROM academy.lesson_progress lp
        WHERE lp.lesson_id = l.id AND lp.first_viewed_at >= b.t0 AND lp.first_viewed_at < b.t1
      ) p ON true
      LEFT JOIN LATERAL (
        SELECT count(*) AS attempts,
               count(DISTINCT aa.user_id) AS attempted,
               count(DISTINCT aa.user_id) FILTER (WHERE aa.passed) AS passed
        FROM academy.assessment_attempts aa
        JOIN academy.lesson_versions lv ON lv.id = aa.lesson_version_id
        WHERE lv.lesson_id = l.id AND aa.created_at >= b.t0 AND aa.created_at < b.t1
      ) a ON true
      WHERE l.course_id = ${course.id}::uuid
      ORDER BY l.position`;
    return {
      course: { slug: courseSlug, title: course.title },
      window,
      lessons: rows.map((r) => ({
        lesson_slug: r.lesson_slug,
        title: r.title,
        module_title: r.module_title,
        position: r.position,
        learners_started: r.started,
        learners_completed: r.completed,
        completion_rate: rate(r.completed, r.started),
        median_minutes_to_complete: r.median_minutes === null ? null : Math.round(r.median_minutes * 10) / 10,
        attempts: r.attempts,
        learners_attempted: r.attempted,
        pass_rate: rate(r.passed, r.attempted),
      })),
    };
  }

  /**
   * Most-missed questions on the LIVE lesson versions of a course (all time). Correctness comes from the
   * `results` array stored on each attempt ({ questionId, correct, ... }); the stored shape is read, never changed.
   */
  async questions(courseSlug: string, limit: number): Promise<QuestionInsightView[]> {
    const course = await this.course(courseSlug);
    const rows = await this.prisma.$queryRaw<
      { lesson_slug: string; lesson_title: string; position: number; prompt_html: string; answered: number; wrong: number }[]
    >`
      WITH live AS (
        SELECT DISTINCT ON (lv.lesson_id) lv.id, lv.lesson_id, lv.title
        FROM academy.lesson_versions lv JOIN academy.lessons l ON l.id = lv.lesson_id
        WHERE l.course_id = ${course.id}::uuid
        ORDER BY lv.lesson_id, lv.version DESC
      )
      SELECT l.slug AS lesson_slug, live.title AS lesson_title, q.position, q.prompt_html,
             count(*)::int AS answered, count(*) FILTER (WHERE NOT (r.value ->> 'correct')::boolean)::int AS wrong
      FROM live
      JOIN academy.lessons l ON l.id = live.lesson_id
      JOIN academy.assessments asm ON asm.lesson_version_id = live.id
      JOIN academy.questions q ON q.assessment_id = asm.id
      JOIN academy.assessment_attempts aa ON aa.lesson_version_id = live.id
      CROSS JOIN LATERAL jsonb_array_elements(aa.results) AS r(value)
      WHERE (r.value ->> 'questionId') = q.id::text
      GROUP BY l.slug, live.title, q.id, q.position, q.prompt_html
      HAVING count(*) FILTER (WHERE NOT (r.value ->> 'correct')::boolean) > 0
      ORDER BY (count(*) FILTER (WHERE NOT (r.value ->> 'correct')::boolean))::float8 / count(*) DESC, count(*) DESC, l.slug, q.position
      LIMIT ${limit}`;
    return rows.map((r) => ({
      lesson_slug: r.lesson_slug,
      lesson_title: r.lesson_title,
      question_position: r.position,
      prompt_excerpt: excerpt(r.prompt_html),
      answered: r.answered,
      wrong_rate: Math.round((r.wrong / r.answered) * 1000) / 1000,
    }));
  }
}
