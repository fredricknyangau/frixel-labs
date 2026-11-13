import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { IdentityService } from '../../identity/index.js';
import { maskEmail } from '../../platform/index.js';

/** Read models for the admin Courses and Course detail pages (ADR-0022). Field names are the API contract (snake_case). */
export interface LiveVersion {
  version: number;
  published_at: string;
  git_sha: string | null;
}

export interface CourseSummaryView {
  slug: string;
  title: string;
  summary: string;
  status: string;
  status_label: string | null;
  review_status: string;
  self_enrol: boolean;
  owner_name: string;
  reviewer_name: string | null;
  live_version: LiveVersion | null;
  module_count: number;
  lesson_count: number;
  active_enrolments: number;
}

export interface PathSummaryView {
  slug: string;
  title: string;
  status: string;
  review_status: string;
  courses: { slug: string; position: number; optional: boolean }[];
}

export interface CourseDetailView {
  course: CourseSummaryView;
  modules: {
    slug: string;
    title: string;
    position: number;
    lessons: {
      slug: string;
      title: string;
      position: number;
      estimated_minutes: number;
      live_version: (LiveVersion & { review_status: string }) | null;
      assessment: { pass_mark_percent: number; question_count: number; attempts_allowed: number | null } | null;
    }[];
  }[];
  versions: { version: number; published_at: string; git_sha: string | null; content_hash: string }[];
}

export interface EnrolmentRowView {
  user_id: string;
  display_name: string;
  email_masked: string;
  source: string;
  granted_by: string;
  created_at: string;
  revoked_at: string | null;
}

interface CourseRow {
  slug: string;
  title: string | null;
  summary: string | null;
  status: string;
  status_label: string | null;
  review_status: string;
  self_enrol: boolean;
  owner_name: string;
  reviewer_name: string | null;
  version: number | null;
  published_at: Date | null;
  git_sha: string | null;
  module_count: number;
  lesson_count: number;
  active_enrolments: number;
}

const toSummary = (r: CourseRow): CourseSummaryView => ({
  slug: r.slug,
  title: r.title ?? r.slug,
  summary: r.summary ?? '',
  status: r.status,
  status_label: r.status_label,
  review_status: r.review_status,
  self_enrol: r.self_enrol,
  owner_name: r.owner_name,
  reviewer_name: r.reviewer_name,
  live_version: r.version === null || r.published_at === null ? null : { version: r.version, published_at: r.published_at.toISOString(), git_sha: r.git_sha },
  module_count: r.module_count,
  lesson_count: r.lesson_count,
  active_enrolments: r.active_enrolments,
});

/**
 * The catalogue as staff see it: what is published, which version is live, how many people hold access.
 * Reads curriculum and enrolment tables only; names come from Identity's public interface (ADR-0017: no private study data).
 * Every statement is a tagged template: all values are bound parameters.
 */
@Injectable()
export class CatalogueAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
  ) {}

  private courseRows(slug: string | null): Promise<CourseRow[]> {
    return this.prisma.$queryRaw<CourseRow[]>`
      SELECT c.slug, cv.title, cv.summary, c.status, c.status_label, c.review_status, c.self_enrol, c.owner_name, c.reviewer_name,
             cv.version, cv.published_at, cv.git_sha,
             (SELECT count(*)::int FROM academy.modules m WHERE m.course_id = c.id) AS module_count,
             (SELECT count(*)::int FROM academy.lessons l WHERE l.course_id = c.id) AS lesson_count,
             (SELECT count(*)::int FROM academy.enrolments e WHERE e.course_id = c.id AND e.revoked_at IS NULL) AS active_enrolments
      FROM academy.courses c
      LEFT JOIN LATERAL (
        SELECT v.title, v.summary, v.version, v.published_at, v.git_sha
        FROM academy.course_versions v WHERE v.course_id = c.id ORDER BY v.version DESC LIMIT 1
      ) cv ON true
      WHERE (${slug}::text IS NULL OR c.slug = ${slug})
      ORDER BY c.slug`;
  }

  async listCourses(): Promise<{ paths: PathSummaryView[]; courses: CourseSummaryView[] }> {
    const [courses, paths] = await Promise.all([
      this.courseRows(null),
      this.prisma.learningPath.findMany({
        orderBy: { slug: 'asc' },
        include: { courses: { orderBy: { position: 'asc' }, include: { course: { select: { slug: true } } } } },
      }),
    ]);
    return {
      paths: paths.map((p) => ({
        slug: p.slug,
        title: p.title,
        status: p.status,
        review_status: p.reviewStatus,
        courses: p.courses.map((pc) => ({ slug: pc.course.slug, position: pc.position, optional: pc.optional })),
      })),
      courses: courses.map(toSummary),
    };
  }

  async courseDetail(slug: string): Promise<CourseDetailView> {
    const [row] = await this.courseRows(slug);
    if (!row) throw AppError.notFound('Course not found');
    const [lessons, versions] = await Promise.all([
      this.prisma.$queryRaw<
        {
          module_slug: string; module_title: string; module_position: number;
          slug: string; title: string; position: number; estimated_minutes: number;
          version: number | null; published_at: Date | null; git_sha: string | null; review_status: string | null;
          pass_mark_percent: number | null; attempts_allowed: number | null; question_count: number | null;
        }[]
      >`
        SELECT m.slug AS module_slug, m.title AS module_title, m.position AS module_position,
               l.slug, l.title, l.position, l.estimated_minutes,
               lv.version, lv.published_at, lv.git_sha, lv.review_status,
               a.pass_mark_percent, a.attempts_allowed,
               (SELECT count(*)::int FROM academy.questions q WHERE q.assessment_id = a.id) AS question_count
        FROM academy.lessons l
        JOIN academy.modules m ON m.id = l.module_id
        LEFT JOIN LATERAL (
          SELECT v.id, v.version, v.published_at, v.git_sha, v.review_status
          FROM academy.lesson_versions v WHERE v.lesson_id = l.id ORDER BY v.version DESC LIMIT 1
        ) lv ON true
        LEFT JOIN academy.assessments a ON a.lesson_version_id = lv.id
        WHERE l.course_id = (SELECT id FROM academy.courses WHERE slug = ${slug})
        ORDER BY m.position, l.position`,
      this.prisma.$queryRaw<{ version: number; published_at: Date; git_sha: string | null; content_hash: string }[]>`
        SELECT v.version, v.published_at, v.git_sha, v.content_hash
        FROM academy.course_versions v JOIN academy.courses c ON c.id = v.course_id
        WHERE c.slug = ${slug} ORDER BY v.version DESC`,
    ]);
    const modules = new Map<string, CourseDetailView['modules'][number]>();
    for (const l of lessons) {
      let mod = modules.get(l.module_slug);
      if (!mod) {
        mod = { slug: l.module_slug, title: l.module_title, position: l.module_position, lessons: [] };
        modules.set(l.module_slug, mod);
      }
      mod.lessons.push({
        slug: l.slug,
        title: l.title,
        position: l.position,
        estimated_minutes: l.estimated_minutes,
        live_version: l.version === null || l.published_at === null ? null : { version: l.version, published_at: l.published_at.toISOString(), git_sha: l.git_sha, review_status: l.review_status ?? 'draft' },
        assessment: l.pass_mark_percent === null ? null : { pass_mark_percent: l.pass_mark_percent, question_count: l.question_count ?? 0, attempts_allowed: l.attempts_allowed },
      });
    }
    return {
      course: toSummary(row),
      modules: [...modules.values()],
      versions: versions.map((v) => ({ version: v.version, published_at: v.published_at.toISOString(), git_sha: v.git_sha, content_hash: v.content_hash })),
    };
  }

  /** Newest first, keyset on (created_at, id). `status` filters on revoked_at. A missing course answers 404. */
  async enrolments(slug: string, opts: { status: 'active' | 'revoked' | 'all'; limit: number; cursor?: string }): Promise<{ items: EnrolmentRowView[]; nextCursor: string | null }> {
    const course = await this.prisma.course.findUnique({ where: { slug }, select: { id: true } });
    if (!course) throw AppError.notFound('Course not found');
    const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
    const rows = await this.prisma.$queryRaw<
      { id: string; user_id: string; source: string; granted_by: string; created_iso: string; revoked_at: Date | null }[]
    >`
      SELECT e.id::text, e.user_id::text, e.source, e.granted_by,
             to_char(e.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso, e.revoked_at
      FROM academy.enrolments e
      WHERE e.course_id = ${course.id}::uuid
        AND (${opts.status}::text = 'all' OR (${opts.status}::text = 'active' AND e.revoked_at IS NULL) OR (${opts.status}::text = 'revoked' AND e.revoked_at IS NOT NULL))
        AND (${cursor?.t ?? null}::timestamptz IS NULL OR (e.created_at, e.id) < (${cursor?.t ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT ${opts.limit + 1}`;
    const page = rows.slice(0, opts.limit);
    const people = await this.identity.getUserSummaries(page.map((r) => r.user_id));
    const last = page[page.length - 1];
    return {
      items: page.map((r) => {
        const person = people.get(r.user_id);
        return {
          user_id: r.user_id,
          display_name: person?.displayName ?? 'Unknown learner',
          email_masked: person ? maskEmail(person.email) : '',
          source: r.source,
          granted_by: r.granted_by,
          created_at: r.created_iso,
          revoked_at: r.revoked_at?.toISOString() ?? null,
        };
      }),
      nextCursor: rows.length > opts.limit && last ? encodeCursor(last.created_iso, last.id) : null,
    };
  }
}
