import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { lessonCode } from '../../domain/study.js';
import { asStrings, LearnerContextService } from '../learner-context.service.js';
import { LearnerRepository } from '../../repositories/learner.repository.js';

/** The learning map (#5): path -> courses (branches) -> lessons (twigs), plus the learner's own twigs. */
@Injectable()
export class MapService {
  constructor(private readonly prisma: PrismaService, private readonly repo: LearnerRepository, private readonly context: LearnerContextService) {}

  async map(userId: string, pathSlug: string) {
    const path = await this.prisma.learningPath.findFirst({
      where: { slug: pathSlug, courses: { some: { course: { enrolments: { some: { userId, revokedAt: null } } } } } },
      include: { courses: { orderBy: { position: 'asc' }, include: { course: { include: { versions: { orderBy: { version: 'desc' }, take: 1 } } } } } },
    });
    if (!path) throw AppError.notFound('Path not found'); // not enrolled in any course of the path
    const built = [];
    const lessonIds: string[] = [];
    for (const pc of path.courses) {
      const mine = await this.repo.findAccessibleCourse(userId, pc.course.slug);
      const ctx = mine ? await this.context.build(userId, mine) : null;
      if (ctx) for (const f of ctx.flat) lessonIds.push(f.lesson.id);
      built.push({ pc, ctx });
    }
    const [twigs, comps] = await Promise.all([
      this.prisma.mapTwig.findMany({ where: { userId, lessonId: { in: lessonIds } }, orderBy: { createdAt: 'asc' } }),
      this.prisma.lessonCompetency.findMany({ where: { lessonId: { in: lessonIds } }, include: { competency: true } }),
    ]);
    const capstone = await this.repo.capstoneForPath(path.id);
    let nextSeen = false;
    return {
      path: { slug: path.slug, title: path.title, outcome: path.outcome, statusLabel: path.statusLabel },
      capstone: capstone ? { slug: capstone.slug, title: capstone.title } : null,
      courses: built.map(({ pc, ctx }) => {
        const v = pc.course.versions[0];
        return {
          slug: pc.course.slug, title: v?.title ?? pc.course.slug, optional: pc.optional, position: pc.position, enrolled: ctx !== null,
          lessons: ctx === null ? [] : ctx.flat.map((f) => {
            const state = ctx.states.get(f.lesson.id) ?? 'locked';
            const isNext = !nextSeen && ctx.resumeId === f.lesson.id;
            if (isNext) nextSeen = true;
            const ver = f.lesson.versions[0];
            const reqs = ctx.outline.find((o) => o.id === f.lesson.id)?.requires ?? [];
            return {
              id: f.lesson.id, slug: f.lesson.slug, title: f.lesson.title, moduleTitle: f.module.title, moduleSlug: f.module.slug, moduleSummary: f.module.summary, code: lessonCode(f.module.slug, f.module.lessons.findIndex((x) => x.id === f.lesson.id)), state, isNext,
              estimatedMinutes: f.lesson.estimatedMinutes, outcomes: asStrings(ver?.outcomes),
              requires: reqs.map((r) => ({ id: r, title: ctx.flat.find((x) => x.lesson.id === r)?.lesson.title ?? '' })),
              capstoneMilestones: asStrings(ver?.projectMilestones),
              competencies: comps.filter((c) => c.lessonId === f.lesson.id).map((c) => ({ slug: c.competency.slug, title: c.competency.title, jobTask: c.competency.jobTask })),
              whyNext: isNext ? (reqs.length ? 'It builds on lessons you have completed.' : 'It is the next lesson in this course.') : null,
              twigs: twigs.filter((t) => t.lessonId === f.lesson.id).map((t) => ({ id: t.id, text: t.text, createdAt: t.createdAt.toISOString() })),
            };
          }),
        };
      }),
    };
  }

  async addTwig(userId: string, input: { lessonId: string; text: string }) {
    const text = input.text.trim();
    if (!text) throw AppError.validation('Write something first', { text: ['required'] });
    const lesson = await this.prisma.lesson.findFirst({ where: { id: input.lessonId, course: { enrolments: { some: { userId, revokedAt: null } } } }, select: { id: true } });
    if (!lesson) throw AppError.notFound('Lesson not found');
    if ((await this.prisma.mapTwig.count({ where: { userId, lessonId: lesson.id } })) >= 20) throw AppError.conflict('That branch has enough twigs for now');
    const t = await this.prisma.mapTwig.create({ data: { userId, lessonId: lesson.id, text } });
    return { id: t.id, lessonId: t.lessonId, text: t.text, createdAt: t.createdAt.toISOString() };
  }

  async removeTwig(userId: string, id: string) {
    await this.prisma.mapTwig.deleteMany({ where: { id, userId } });
    return { deleted: true }; // idempotent; someone else's id deletes nothing and reveals nothing
  }
}
