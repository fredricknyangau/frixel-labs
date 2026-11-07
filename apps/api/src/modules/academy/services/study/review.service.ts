import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { answerProblems, scoreAttempt, type QuestionType } from '../../domain/scoring.js';
import { nextReview } from '../../domain/study.js';

/** Spaced review (G5): Leitner boxes. Scoring stays on the server. */
@Injectable()
export class ReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async due(userId: string, limit = 20) {
    const now = new Date();
    const where = { userId, dueAt: { lte: now } };
    const [rows, total, upcoming] = await Promise.all([
      this.prisma.reviewItem.findMany({
        where, orderBy: { dueAt: 'asc' }, take: limit,
        include: { question: { include: { options: { orderBy: { position: 'asc' } }, assessment: { include: { lessonVersion: { include: { lesson: { include: { course: true } } } } } } } } },
      }),
      this.prisma.reviewItem.count({ where }),
      this.prisma.reviewItem.count({ where: { userId, dueAt: { gt: now } } }),
    ]);
    return {
      total, upcoming,
      items: rows.filter((r) => r.question).map((r) => {
        const q = r.question!; const lesson = q.assessment.lessonVersion.lesson;
        return {
          id: r.id, box: r.box, dueAt: r.dueAt.toISOString(),
          question: { id: q.id, type: q.type, promptHtml: q.promptHtml, options: q.options.map((o) => ({ id: o.id, labelHtml: o.labelHtml })) }, // never isCorrect
          lesson: { slug: lesson.slug, title: lesson.title, courseSlug: lesson.course.slug, sectionRef: q.sectionRef },
        };
      }),
    };
  }

  async result(userId: string, id: string, input: { optionIds: string[] }) {
    const item = await this.prisma.reviewItem.findFirst({ where: { id, userId }, include: { question: { include: { options: true } } } });
    if (!item?.question) throw AppError.notFound('Review item not found');
    const q = item.question;
    const scorable = [{ id: q.id, type: q.type as QuestionType, points: 1, options: q.options.map((o) => ({ id: o.id, isCorrect: o.isCorrect })) }];
    const problems = answerProblems({ [q.id]: input.optionIds }, scorable);
    if (problems.length > 0) throw AppError.validation('Answer is malformed', { optionIds: problems });
    const scored = scoreAttempt(scorable, { [q.id]: input.optionIds });
    const correct = scored.results[0]!.correct;
    const now = new Date();
    const next = nextReview(item.box, correct, now);
    await this.prisma.reviewItem.update({ where: { id }, data: next });
    return { correct, correctOptionIds: scored.results[0]!.correctOptionIds, explanationHtml: q.explanationHtml, box: next.box, dueAt: next.dueAt.toISOString() };
  }
}
