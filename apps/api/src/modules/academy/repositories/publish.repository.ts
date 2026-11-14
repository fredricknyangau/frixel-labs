import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { DbClient } from '../../../core/database/db-client.js';

export interface QuestionWrite {
  position: number;
  type: string;
  promptHtml: string;
  explanationHtml: string;
  hintHtml?: string;
  sectionRef: string;
  outcomeRefs: number[];
  points: number;
  options: { position: number; labelHtml: string; isCorrect: boolean; feedbackHtml?: string }[];
}

/**
 * Write side of the content pipeline (ADR-0013). Every method takes the `tx`
 * client: the publish service wraps the whole publish in ONE transaction so a
 * failure half-way leaves the database exactly as it was.
 */
@Injectable()
export class PublishRepository {
  /**
   * Serialise concurrent publishes. `pg_advisory_xact_lock` takes an
   * application-defined lock that is released automatically when the
   * transaction ends. Without it, two simultaneous publishes could both decide
   * "the next lesson version is 3" and one would fail on the unique index.
   * Raw SQL because Prisma has no API for advisory locks ($executeRaw because the function returns void, which $queryRaw cannot deserialize). Values are bound
   * parameters (tagged template), never string-concatenated.
   */
  async lockPublishing(tx: DbClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'academy.publish'}))`;
  }

  upsertCourse(
    tx: DbClient,
    d: { slug: string; status: string; statusLabel?: string; ownerName: string; reviewerName?: string; reviewStatus: string; selfEnrol: boolean },
  ) {
    const data = {
      status: d.status,
      statusLabel: d.statusLabel ?? null,
      ownerName: d.ownerName,
      reviewerName: d.reviewerName ?? null,
      reviewStatus: d.reviewStatus,
      selfEnrol: d.selfEnrol,
    };
    return tx.course.upsert({ where: { slug: d.slug }, create: { slug: d.slug, ...data }, update: data });
  }

  latestCourseVersion(tx: DbClient, courseId: string) {
    return tx.courseVersion.findFirst({ where: { courseId }, orderBy: { version: 'desc' } });
  }

  createCourseVersion(
    tx: DbClient,
    d: { courseId: string; version: number; title: string; summary: string; outcomes: string[]; prerequisiteText: string[]; estimateMinutes: number; capstoneSupports: string[]; contentHash: string; gitSha?: string },
  ) {
    return tx.courseVersion.create({
      data: {
        courseId: d.courseId,
        version: d.version,
        title: d.title,
        summary: d.summary,
        outcomes: d.outcomes,
        prerequisiteText: d.prerequisiteText,
        estimateMinutes: d.estimateMinutes,
        capstoneSupports: d.capstoneSupports,
        contentHash: d.contentHash,
        gitSha: d.gitSha ?? null,
      },
    });
  }

  upsertModule(tx: DbClient, d: { courseId: string; slug: string; title: string; summary: string; position: number }) {
    const data = { title: d.title, summary: d.summary, position: d.position };
    return tx.module.upsert({
      where: { courseId_slug: { courseId: d.courseId, slug: d.slug } },
      create: { courseId: d.courseId, slug: d.slug, ...data },
      update: data,
    });
  }

  upsertLesson(
    tx: DbClient,
    d: { courseId: string; moduleId: string; slug: string; title: string; position: number; estimatedMinutes: number },
  ) {
    const data = { moduleId: d.moduleId, title: d.title, position: d.position, estimatedMinutes: d.estimatedMinutes };
    return tx.lesson.upsert({
      where: { courseId_slug: { courseId: d.courseId, slug: d.slug } },
      create: { courseId: d.courseId, slug: d.slug, ...data },
      update: data,
    });
  }

  lessonSlugsInCourse(tx: DbClient, courseId: string) {
    return tx.lesson.findMany({ where: { courseId }, select: { slug: true } });
  }

  latestLessonVersion(tx: DbClient, lessonId: string) {
    return tx.lessonVersion.findFirst({ where: { lessonId }, orderBy: { version: 'desc' } });
  }

  /** Creates an immutable lesson version with its assessment, questions and options. */
  async createLessonVersion(
    tx: DbClient,
    d: {
      lessonId: string;
      version: number;
      title: string;
      outcomes: string[];
      prerequisiteText: string[];
      bodyHtml: string;
      summaryHtml: string;
      nextStepHtml: string;
      toc: Prisma.InputJsonValue;
      projectMilestones: string[];
      setupGuideSlug?: string;
      reviewStatus: string;
      contentHash: string;
      gitSha?: string;
      quiz?: { passMarkPercent: number; attemptsAllowed?: number; shuffleOptions: boolean; questions: QuestionWrite[] };
    },
  ) {
    const version = await tx.lessonVersion.create({
      data: {
        lessonId: d.lessonId,
        version: d.version,
        title: d.title,
        outcomes: d.outcomes,
        prerequisiteText: d.prerequisiteText,
        bodyHtml: d.bodyHtml,
        summaryHtml: d.summaryHtml,
        nextStepHtml: d.nextStepHtml,
        toc: d.toc,
        projectMilestones: d.projectMilestones,
        setupGuideSlug: d.setupGuideSlug ?? null,
        reviewStatus: d.reviewStatus,
        contentHash: d.contentHash,
        gitSha: d.gitSha ?? null,
      },
    });
    if (d.quiz) {
      await tx.assessment.create({
        data: {
          lessonVersionId: version.id,
          passMarkPercent: d.quiz.passMarkPercent,
          attemptsAllowed: d.quiz.attemptsAllowed ?? null,
          shuffleOptions: d.quiz.shuffleOptions,
          // nested create: assessment + questions + options in one statement graph
          questions: {
            create: d.quiz.questions.map((q) => ({
              position: q.position,
              type: q.type,
              promptHtml: q.promptHtml,
              explanationHtml: q.explanationHtml,
              hintHtml: q.hintHtml ?? null,
              sectionRef: q.sectionRef,
              outcomeRefs: q.outcomeRefs,
              points: q.points,
              options: { create: q.options.map((o) => ({ ...o, feedbackHtml: o.feedbackHtml ?? null })) },
            })),
          },
        },
      });
    }
    return version;
  }

  /** Prerequisites are DERIVED from content, so they are replaced wholesale. */
  async replacePrerequisites(
    tx: DbClient,
    courseId: string,
    rows: { lessonId?: string; requiredLessonId?: string; requiredCourseId?: string; competency?: string }[],
  ) {
    await tx.prerequisite.deleteMany({ where: { courseId } });
    if (rows.length > 0) await tx.prerequisite.createMany({ data: rows.map((r) => ({ courseId, ...r })) });
  }

  upsertPath(
    tx: DbClient,
    d: { slug: string; title: string; summary: string; outcome: string; status: string; statusLabel?: string; ownerName: string; reviewerName?: string; reviewStatus: string; proposedModules: Prisma.InputJsonValue },
  ) {
    const data = {
      title: d.title,
      summary: d.summary,
      outcome: d.outcome,
      status: d.status,
      statusLabel: d.statusLabel ?? null,
      ownerName: d.ownerName,
      reviewerName: d.reviewerName ?? null,
      reviewStatus: d.reviewStatus,
      proposedModules: d.proposedModules,
    };
    return tx.learningPath.upsert({ where: { slug: d.slug }, create: { slug: d.slug, ...data }, update: data });
  }

  /**
   * Retire paths and courses that are no longer in content (Git is the source of truth, ADR-0013). Rows, versions and
   * learner attempts are kept; only `status` changes, so they leave the public catalogue. Returns the retired slugs.
   */
  async retireMissing(tx: DbClient, keep: { pathSlugs: string[]; courseSlugs: string[] }): Promise<{ paths: string[]; courses: string[] }> {
    const paths = await tx.learningPath.findMany({ where: { slug: { notIn: keep.pathSlugs }, status: { not: 'retired' } }, select: { slug: true } });
    const courses = await tx.course.findMany({ where: { slug: { notIn: keep.courseSlugs }, status: { not: 'retired' } }, select: { slug: true } });
    if (paths.length > 0) await tx.learningPath.updateMany({ where: { slug: { in: paths.map((p) => p.slug) } }, data: { status: 'retired' } });
    if (courses.length > 0) await tx.course.updateMany({ where: { slug: { in: courses.map((c) => c.slug) } }, data: { status: 'retired' } });
    return { paths: paths.map((p) => p.slug), courses: courses.map((c) => c.slug) };
  }

  async replacePathCourses(tx: DbClient, pathId: string, rows: { courseId: string; position: number; optional: boolean }[]) {
    await tx.pathCourse.deleteMany({ where: { pathId } });
    await tx.pathCourse.createMany({ data: rows.map((r) => ({ pathId, ...r })) });
  }

  upsertGuide(tx: DbClient, slug: string) {
    return tx.setupGuide.upsert({ where: { slug }, create: { slug }, update: {} });
  }

  latestGuideVersion(tx: DbClient, guideId: string) {
    return tx.setupGuideVersion.findFirst({ where: { guideId }, orderBy: { version: 'desc' } });
  }

  createGuideVersion(
    tx: DbClient,
    d: {
      guideId: string; version: number; title: string; summary: string; ownerName: string; reviewerName?: string; reviewStatus: string;
      lastVerified?: string; testedVersions: string[]; platforms: Prisma.InputJsonValue; bodyHtml: string; toc: Prisma.InputJsonValue;
      contentHash: string; gitSha?: string;
    },
  ) {
    return tx.setupGuideVersion.create({
      data: { ...d, reviewerName: d.reviewerName ?? null, lastVerified: d.lastVerified ?? null, gitSha: d.gitSha ?? null },
    });
  }

  // ----- v2: competencies (G3) and capstone briefs (G1) ---------------------
  async syncCompetencies(tx: DbClient, defs: { slug: string; title: string; jobTask: string }[]) {
    const ids = new Map<string, string>();
    for (const d of defs) {
      const row = await tx.competency.upsert({ where: { slug: d.slug }, create: d, update: { title: d.title, jobTask: d.jobTask } });
      ids.set(d.slug, row.id);
    }
    return ids;
  }

  /** Replaces a lesson's competency links. Lessons are mutable rows, so this is a plain replace (idempotent). */
  async replaceLessonCompetencies(tx: DbClient, lessonId: string, rows: { competencyId: string; outcomes: number[] }[]) {
    await tx.lessonCompetency.deleteMany({ where: { lessonId } });
    if (rows.length > 0) await tx.lessonCompetency.createMany({ data: rows.map((r) => ({ lessonId, competencyId: r.competencyId, outcomes: r.outcomes })) });
  }

  upsertCapstone(tx: DbClient, d: { slug: string; pathId: string; title: string; brief: string; level: string; clientBrief: Prisma.InputJsonValue }) {
    const { slug, ...data } = d;
    return tx.capstoneDefinition.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  }
}
