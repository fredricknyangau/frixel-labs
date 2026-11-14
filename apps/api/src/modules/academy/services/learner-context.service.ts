import { Injectable } from '@nestjs/common';
import { AppError } from '../../../core/errors/app-error.js';
import { lessonStates, pathOrderBlocks, resumeLessonId, type LessonState, type OutlineLesson, type ProgressSnapshot } from '../domain/progress-rules.js';
import { LearnerRepository } from '../repositories/learner.repository.js';

type Strings = string[];
export const asStrings = (v: unknown): Strings => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * Builds the per-learner view of one course (lessons, prerequisites, progress,
 * states, resume) and is the single place where "is this learner allowed to
 * see this course?" is answered.
 */
@Injectable()
export class LearnerContextService {
  constructor(private readonly repo: LearnerRepository) {}

  /** 404 (not 403) when the user has no active enrolment: the course must not even look like it exists. */
  async requireCourse(userId: string, courseSlug: string) {
    const course = await this.repo.findAccessibleCourse(userId, courseSlug);
    if (!course) throw AppError.notFound('Course not found');
    return course;
  }

  async build(userId: string, course: { id: string }) {
    const [modules, prereqs, progressRows, requiredCourses, inPath] = await Promise.all([
      this.repo.modulesWithLessons(course.id),
      this.repo.lessonPrerequisites(course.id),
      this.repo.progressFor(userId, course.id),
      this.repo.requiredCourses(course.id),
      this.repo.isInPath(course.id),
    ]);

    // Course-level prerequisite: every required course must be fully completed.
    let courseLocked = false;
    const unmetCourses: { slug: string; title: string }[] = [];
    for (const r of requiredCourses) {
      if (r.requiredCourse && !(await this.repo.isCourseCompleted(userId, r.requiredCourse.id))) {
        courseLocked = true;
        unmetCourses.push({ slug: r.requiredCourse.slug, title: r.requiredCourse.versions[0]?.title ?? r.requiredCourse.slug });
      }
    }

    const requiresBy = new Map<string, string[]>();
    for (const p of prereqs) {
      if (p.lessonId && p.requiredLessonId) requiresBy.set(p.lessonId, [...(requiresBy.get(p.lessonId) ?? []), p.requiredLessonId]);
    }
    const flat = modules.flatMap((m) => m.lessons.map((l) => ({ module: m, lesson: l })));
    const outline: OutlineLesson[] = flat.map(({ lesson }) => ({ id: lesson.id, position: lesson.position, requires: requiresBy.get(lesson.id) ?? [] }));
    const progress = new Map<string, ProgressSnapshot>(
      progressRows.map((r) => [r.lessonId, { status: r.status as ProgressSnapshot['status'], lastViewedAt: r.lastViewedAt }]),
    );
    // Path order (slice E7): only courses that are part of a learning path unlock lesson by lesson.
    const pathBlocks = inPath ? pathOrderBlocks([...outline].sort((a, b) => a.position - b.position), progress) : new Map<string, string>();
    const states: Map<string, LessonState> = lessonStates(outline, progress, courseLocked, pathBlocks);
    const resumeId = resumeLessonId(outline, progress, states);
    const completed = outline.filter((l) => states.get(l.id) === 'completed').length;
    return { modules, flat, outline, progress, states, resumeId, completed, total: outline.length, courseLocked, unmetCourses, pathBlocks, inPath };
  }
}

export type CourseContext = Awaited<ReturnType<LearnerContextService['build']>>;
