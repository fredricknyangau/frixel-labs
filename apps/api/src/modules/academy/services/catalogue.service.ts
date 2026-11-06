import { Injectable } from '@nestjs/common';
import { AppError } from '../../../core/errors/app-error.js';
import { STAGES } from '../domain/capstone.js';
import { CatalogueRepository } from '../repositories/catalogue.repository.js';

const stageTitles = (keys: unknown) => asStrings(keys).map((k) => STAGES.find((s) => s.key === k)).filter((s) => !!s).map((s) => ({ key: s.key, stage: s.stage, title: s.title }));
const asStrings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

/** Public catalogue: metadata, outcomes, prerequisites, syllabus. NEVER lesson bodies, quizzes or answers. */
@Injectable()
export class CatalogueService {
  constructor(private readonly repo: CatalogueRepository) {}

  async listPaths(limit: number, offset: number) {
    const { items, total } = await this.repo.listPaths(limit, offset);
    return {
      items: items.map((p) => ({
        slug: p.slug,
        title: p.title,
        summary: p.summary,
        outcome: p.outcome,
        status: p.status,
        statusLabel: p.statusLabel,
        reviewStatus: p.reviewStatus,
        courseCount: p._count.courses,
      })),
      page: { limit, offset, total },
    };
  }

  async getPath(slug: string) {
    const p = await this.repo.findPath(slug);
    if (!p) throw AppError.notFound('Path not found');
    return {
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      outcome: p.outcome,
      status: p.status,
      statusLabel: p.statusLabel,
      reviewStatus: p.reviewStatus,
      owner: p.ownerName,
      // Starting point (docs 01 §7): what the FIRST course expects of a learner.
      startingPoint: asStrings(p.courses[0]?.course.prerequisites.map((x) => x.competency)),
      // Capstone competencies the path's courses support (docs 01 §10), plus the capstone brief.
      capstoneCompetencies: STAGES.filter((s) => p.courses.some((pc) => stageTitles(pc.course.versions[0]?.capstoneSupports).some((x) => x.key === s.key))).map((s) => ({ key: s.key, stage: s.stage, title: s.title })),
      capstone: p.capstones[0] ?? null,
      courses: p.courses.map((pc) => {
        const v = pc.course.versions[0];
        return {
          position: pc.position,
          optional: pc.optional,
          slug: pc.course.slug,
          title: v?.title ?? pc.course.slug,
          summary: v?.summary ?? '',
          outcomes: asStrings(v?.outcomes),
          estimateMinutes: v?.estimateMinutes ?? 0,
          lessonCount: pc.course._count.lessons,
          capstoneSupports: stageTitles(v?.capstoneSupports),
          status: pc.course.status,
          statusLabel: pc.course.statusLabel,
        };
      }),
    };
  }

  async listCourses(limit: number, offset: number) {
    const { items, total } = await this.repo.listCourses(limit, offset);
    return {
      items: items.map((c) => {
        const v = c.versions[0];
        return {
          slug: c.slug,
          title: v?.title ?? c.slug,
          summary: v?.summary ?? '',
          estimateMinutes: v?.estimateMinutes ?? 0,
          lessonCount: c._count.lessons,
          status: c.status,
          statusLabel: c.statusLabel,
          reviewStatus: c.reviewStatus,
        };
      }),
      page: { limit, offset, total },
    };
  }

  async getCourse(slug: string) {
    const c = await this.repo.findCourse(slug);
    if (!c) throw AppError.notFound('Course not found');
    const v = c.versions[0];
    return {
      slug: c.slug,
      title: v?.title ?? c.slug,
      summary: v?.summary ?? '',
      outcomes: asStrings(v?.outcomes),
      estimateMinutes: v?.estimateMinutes ?? 0,
      status: c.status,
      statusLabel: c.statusLabel,
      reviewStatus: c.reviewStatus,
      owner: c.ownerName,
      reviewer: c.reviewerName,
      capstoneSupports: stageTitles(v?.capstoneSupports),
      paths: c.paths.map((p) => p.path),
      prerequisites: {
        courses: c.prerequisites
          .filter((p) => p.requiredCourse && !p.lessonId)
          .map((p) => ({ slug: p.requiredCourse!.slug, title: p.requiredCourse!.versions[0]?.title ?? p.requiredCourse!.slug })),
        knowledge: c.prerequisites.filter((p) => p.competency && !p.lessonId).map((p) => p.competency as string),
      },
      syllabus: c.modules.map((m) => ({
        slug: m.slug,
        title: m.title,
        summary: m.summary,
        lessons: m.lessons.map((l) => ({
          slug: l.slug,
          title: l.title,
          estimatedMinutes: l.estimatedMinutes,
          outcomes: asStrings(l.versions[0]?.outcomes),
          // Structural fact (which lessons must be completed first); no learner data.
          requires: c.prerequisites.filter((p) => p.lessonId === l.id && p.requiredLessonId).map((p) => c.modules.flatMap((m) => m.lessons).find((x) => x.id === p.requiredLessonId)?.title).filter((t): t is string => !!t),
        })),
      })),
    };
  }
}
