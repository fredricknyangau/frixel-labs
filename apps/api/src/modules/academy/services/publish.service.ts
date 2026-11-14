import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { ContentValidationError, loadContent, type LoadedContent } from '../content/content-loader.js';
import { createRenderer, MarkdownContentError, type MarkdownRenderer } from '../content/markdown-renderer.js';
import type { QuestionDefinition } from '../content/schemas.js';
import { PublishRepository, type QuestionWrite } from '../repositories/publish.repository.js';
import { summarise } from '../domain/publish-run.js';
import { PublishRunService } from './publish-run.service.js';

export interface PublishReport {
  courses: { slug: string; courseVersion: 'created' | 'unchanged'; lessonsCreated: string[]; lessonsUnchanged: string[] }[];
  paths: string[];
  guides: string[];
  /** Paths and courses marked `retired` because they are no longer in content (only with `retireMissing`). */
  retired: { paths: string[]; courses: string[] };
}

/** Stable JSON (sorted keys) so the same content always hashes the same. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
}
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Publish use case (ADR-0013): validate -> render -> upsert immutable versions.
 * Idempotent: publishing unchanged content writes no new version rows.
 */
@Injectable()
export class PublishService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: PublishRepository,
    private readonly runs: PublishRunService,
  ) {}

  /** Validation + rendering only; touches no database. Used by `publish-content --dry-run` and tests. */
  async validate(root: string): Promise<LoadedContent> {
    const content = await loadContent(root);
    const renderer = await createRenderer();
    const problems: string[] = [];
    for (const course of content.courses.values()) {
      for (const lesson of course.lessons.values()) {
        let toc;
        try {
          ({ toc } = renderer.renderBlock(lesson.body));
        } catch (error) {
          if (error instanceof MarkdownContentError) { problems.push(`${lesson.file}: ${error.message}`); continue; }
          throw error;
        }
        const ids = new Set(toc.map((t) => t.id));
        for (const [i, q] of (lesson.frontMatter.quiz?.questions ?? []).entries()) {
          if (!ids.has(q.section)) problems.push(`${lesson.file}: question ${i + 1} references section "${q.section}", which is not a heading id in the lesson`);
        }
      }
    }
    for (const course of content.courses.values()) {
      for (const lesson of course.lessons.values()) {
        const g = lesson.frontMatter.setup_guide;
        if (g && !content.guides.has(g)) problems.push(`${lesson.file}: setup_guide "${g}" does not exist in guides/`);
      }
    }
    for (const guide of content.guides.values()) {
      try { renderer.renderBlock(guide.body); } catch (error) {
        if (error instanceof MarkdownContentError) problems.push(`${guide.file}: ${error.message}`); else throw error;
      }
    }
    if (problems.length > 0) throw new ContentValidationError(problems);
    return content;
  }

  /**
   * Publish and record the run (ADR-0022): a `running` row first, then `succeeded` (with the system audit row) or
   * `failed` (trimmed message). The original error is always rethrown.
   */
  async publishRecorded(root: string, options: { gitSha?: string; trigger: 'ci' | 'cli'; actor: string; retireMissing?: boolean }): Promise<PublishReport> {
    const runId = await this.runs.start({ trigger: options.trigger, actor: options.actor, gitSha: options.gitSha });
    try {
      const report = await this.publish(root, { gitSha: options.gitSha, retireMissing: options.retireMissing });
      await this.runs.succeed(runId, summarise(report));
      return report;
    } catch (error) {
      await this.runs.fail(runId, error);
      throw error;
    }
  }

  /**
   * `retireMissing`: treat `root` as the COMPLETE content set and mark every path or course in the database that is not
   * in it as `retired` (kept, hidden from the catalogue). The CLI and CI pass it; tests that publish partial fixtures
   * into a shared database do not.
   */
  async publish(root: string, options: { gitSha?: string; retireMissing?: boolean } = {}): Promise<PublishReport> {
    const content = await this.validate(root); // nothing is written if this throws
    const renderer = await createRenderer();
    const report: PublishReport = { courses: [], paths: [], guides: [], retired: { paths: [], courses: [] } };

    await this.prisma.$transaction(
      async (tx) => {
        await this.repo.lockPublishing(tx);

        // Pass 1: courses, modules, lessons, versions.
        const courseIds = new Map<string, string>();
        const lessonIds = new Map<string, Map<string, string>>();
        for (const [slug, course] of content.courses) {
          const def = course.definition;
          const row = await this.repo.upsertCourse(tx, {
            slug,
            status: def.status,
            statusLabel: def.status_label,
            ownerName: def.owner,
            reviewerName: def.reviewer,
            reviewStatus: def.review_status,
            selfEnrol: def.self_enrol,
          });
          courseIds.set(slug, row.id);

          // Refuse to silently orphan lessons that exist in the database but not in content.
          const known = new Set(def.modules.flatMap((m) => m.lessons));
          const orphans = (await this.repo.lessonSlugsInCourse(tx, row.id)).map((l) => l.slug).filter((s) => !known.has(s));
          if (orphans.length > 0) {
            throw new ContentValidationError([`course ${slug}: lessons exist in the database but not in content (${orphans.join(', ')}). Removing lessons is not supported in v1.`]);
          }

          const entry = { slug, courseVersion: 'unchanged' as 'created' | 'unchanged', lessonsCreated: [] as string[], lessonsUnchanged: [] as string[] };
          const lessonMap = new Map<string, string>();
          let position = 0;
          let totalMinutes = 0;
          for (const [mIndex, mod] of def.modules.entries()) {
            const moduleRow = await this.repo.upsertModule(tx, { courseId: row.id, slug: mod.slug, title: mod.title, summary: mod.summary, position: mIndex + 1 });
            for (const lessonSlug of mod.lessons) {
              const lesson = course.lessons.get(lessonSlug)!;
              const fm = lesson.frontMatter;
              position += 1;
              totalMinutes += fm.estimated_minutes;
              const lessonRow = await this.repo.upsertLesson(tx, {
                courseId: row.id,
                moduleId: moduleRow.id,
                slug: lessonSlug,
                title: fm.title,
                position,
                estimatedMinutes: fm.estimated_minutes,
              });
              lessonMap.set(lessonSlug, lessonRow.id);

              // competency links are replaced on every publish (not versioned), so they are left out of the hash
              const contentHash = sha256(canonical({ fm: { ...fm, competencies: undefined }, body: lesson.body }));
              const rendered = renderer.renderBlock(lesson.body);
              const latest = await this.repo.latestLessonVersion(tx, lessonRow.id);
              if (latest?.contentHash === contentHash) {
                entry.lessonsUnchanged.push(lessonSlug);
                continue;
              }
              await this.repo.createLessonVersion(tx, {
                lessonId: lessonRow.id,
                version: (latest?.version ?? 0) + 1,
                title: fm.title,
                outcomes: fm.outcomes,
                prerequisiteText: fm.prerequisites_text,
                bodyHtml: rendered.html,
                summaryHtml: renderer.renderBlock(fm.summary).html,
                nextStepHtml: renderer.renderBlock(fm.next_step).html,
                toc: rendered.toc as unknown as Prisma.InputJsonValue,
                projectMilestones: rendered.milestones,
                setupGuideSlug: fm.setup_guide,
                reviewStatus: fm.review_status,
                contentHash,
                gitSha: options.gitSha,
                quiz: fm.quiz && {
                  passMarkPercent: fm.quiz.pass_mark,
                  attemptsAllowed: fm.quiz.attempts_allowed,
                  shuffleOptions: fm.quiz.shuffle,
                  questions: fm.quiz.questions.map((q, i) => this.toQuestionWrite(q, i + 1, renderer)),
                },
              });
              entry.lessonsCreated.push(lessonSlug);
            }
          }
          lessonIds.set(slug, lessonMap);

          const courseHash = sha256(canonical({ title: def.title, summary: def.summary, outcomes: def.outcomes, prereq: def.prerequisites_text, minutes: totalMinutes, supports: def.capstone_supports }));
          const latestCourse = await this.repo.latestCourseVersion(tx, row.id);
          if (latestCourse?.contentHash !== courseHash) {
            await this.repo.createCourseVersion(tx, {
              courseId: row.id,
              version: (latestCourse?.version ?? 0) + 1,
              title: def.title,
              summary: def.summary,
              outcomes: def.outcomes,
              prerequisiteText: def.prerequisites_text,
              estimateMinutes: totalMinutes,
              capstoneSupports: def.capstone_supports,
              contentHash: courseHash,
              gitSha: options.gitSha,
            });
            entry.courseVersion = 'created';
          }
          report.courses.push(entry);
        }

        // Competencies (G3): upsert definitions, then replace each lesson's links.
        const competencyIds = await this.repo.syncCompetencies(tx, [...content.competencies.values()].map((c) => ({ slug: c.slug, title: c.title, jobTask: c.job_task })));
        for (const [slug, course] of content.courses) {
          for (const [lessonSlug, lesson] of course.lessons) {
            await this.repo.replaceLessonCompetencies(tx, lessonIds.get(slug)!.get(lessonSlug)!, lesson.frontMatter.competencies.map((c) => ({ competencyId: competencyIds.get(c.slug)!, outcomes: c.outcomes })));
          }
        }

        // Pass 2: prerequisites (need every course/lesson id) and paths.
        for (const [slug, course] of content.courses) {
          const ids = lessonIds.get(slug)!;
          const rows: Parameters<PublishRepository['replacePrerequisites']>[2] = [];
          for (const [lessonSlug, lesson] of course.lessons) {
            for (const required of lesson.frontMatter.requires) {
              rows.push({ lessonId: ids.get(lessonSlug)!, requiredLessonId: ids.get(required)! });
            }
            for (const text of lesson.frontMatter.prerequisites_text) rows.push({ lessonId: ids.get(lessonSlug)!, competency: text });
          }
          for (const required of course.definition.requires_courses) rows.push({ requiredCourseId: courseIds.get(required)! });
          for (const text of course.definition.prerequisites_text) rows.push({ competency: text });
          await this.repo.replacePrerequisites(tx, courseIds.get(slug)!, rows);
        }
        for (const p of content.paths) {
          const row = await this.repo.upsertPath(tx, {
            slug: p.slug,
            title: p.title,
            summary: p.summary,
            outcome: p.outcome,
            status: p.status,
            statusLabel: p.status_label,
            ownerName: p.owner,
            reviewerName: p.reviewer,
            reviewStatus: p.review_status,
            proposedModules: p.proposed_modules as unknown as Prisma.InputJsonValue,
          });
          const cap = content.capstones.get(p.slug);
          if (cap) {
            await this.repo.upsertCapstone(tx, { slug: `${p.slug}-capstone`, pathId: row.id, title: cap.title, brief: cap.summary, level: cap.level, clientBrief: cap.brief as unknown as Prisma.InputJsonValue });
          }
          await this.repo.replacePathCourses(tx, row.id, p.courses.map((c, i) => ({ courseId: courseIds.get(c.slug)!, position: i + 1, optional: c.optional })));
          report.paths.push(p.slug);
        }

        // Setup guides (docs 05): immutable versions, idempotent.
        for (const [slug, guide] of content.guides) {
          const fm = guide.frontMatter;
          const hash = sha256(canonical({ fm, body: guide.body }));
          const row = await this.repo.upsertGuide(tx, slug);
          const latest = await this.repo.latestGuideVersion(tx, row.id);
          if (latest?.contentHash === hash) continue;
          const rendered = renderer.renderBlock(guide.body);
          await this.repo.createGuideVersion(tx, {
            guideId: row.id, version: (latest?.version ?? 0) + 1, title: fm.title, summary: fm.summary, ownerName: fm.owner,
            reviewerName: fm.reviewer, reviewStatus: fm.review_status, lastVerified: fm.last_verified,
            testedVersions: fm.tested_versions, platforms: fm.platforms as unknown as Prisma.InputJsonValue,
            bodyHtml: rendered.html, toc: rendered.toc as unknown as Prisma.InputJsonValue, contentHash: hash, gitSha: options.gitSha,
          });
          report.guides.push(slug);
        }

        if (options.retireMissing) {
          report.retired = await this.repo.retireMissing(tx, { pathSlugs: content.paths.map((p) => p.slug), courseSlugs: [...content.courses.keys()] });
        }
      },
      // Publishing renders and writes many rows; the 5s default is too short.
      { timeout: 120_000, maxWait: 10_000 },
    );
    return report;
  }

  private toQuestionWrite(question: QuestionDefinition, position: number, renderer: MarkdownRenderer): QuestionWrite {
    const options =
      question.type === 'true_false'
        ? [
            { text: 'True', correct: question.answer === true, why: question.feedback_true },
            { text: 'False', correct: question.answer === false, why: question.feedback_false },
          ]
        : (question.options ?? []);
    return {
      position,
      type: question.type,
      promptHtml: renderer.renderInline(question.prompt),
      explanationHtml: renderer.renderInline(question.explanation),
      hintHtml: question.hint ? renderer.renderInline(question.hint) : undefined,
      sectionRef: question.section,
      outcomeRefs: question.outcomes,
      points: question.points,
      options: options.map((o, i) => ({ position: i + 1, labelHtml: renderer.renderInline(o.text), isCorrect: o.correct, feedbackHtml: o.why && !o.correct ? renderer.renderInline(o.why) : undefined })),
    };
  }
}
