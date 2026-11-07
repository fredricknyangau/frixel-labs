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

  /**
   * The scored attempt: the Leitner box moves once, on the FIRST answer. A right answer reveals the answer and
   * explanation. A wrong one is hint-first: only the hint (and why the chosen option misleads) comes back, never the
   * answer; the learner may then call `retry`, which never touches the schedule.
   */
  async result(userId: string, id: string, input: { optionIds: string[] }) {
    const item = await this.owned(userId, id);
    const q = item.question!;
    const { correct, correctOptionIds } = this.score(q, input.optionIds);
    const now = new Date();
    if (item.dueAt.getTime() > now.getTime()) throw AppError.conflict('This card is not due. Use retry to try a missed card again');
    const next = nextReview(item.box, correct, now);
    // Compare-and-set on dueAt: of two concurrent or replayed answers, only the first moves the box.
    const moved = await this.prisma.reviewItem.updateMany({ where: { id, userId, dueAt: item.dueAt }, data: next });
    if (moved.count === 0) throw AppError.conflict('This card was already answered');
    const base = { correct, box: next.box, dueAt: next.dueAt.toISOString() };
    return correct ? { ...base, correctOptionIds, explanationHtml: q.explanationHtml } : { ...base, ...this.hint(q, input.optionIds), canRetry: true };
  }

  /** Another go after a miss (within an hour of it). Does not change the schedule. `showAnswer` is the explicit "show me". */
  async retry(userId: string, id: string, input: { optionIds: string[]; showAnswer?: boolean }) {
    const item = await this.owned(userId, id);
    const q = item.question!;
    if (item.lastResult !== 'missed' || Date.now() - item.updatedAt.getTime() > 60 * 60_000) throw AppError.conflict('There is nothing to retry for this card');
    const { correct, correctOptionIds } = this.score(q, input.optionIds);
    if (correct || input.showAnswer) return { correct, correctOptionIds, explanationHtml: q.explanationHtml };
    return { correct, ...this.hint(q, input.optionIds), canRetry: true };
  }

  private async owned(userId: string, id: string) {
    const item = await this.prisma.reviewItem.findFirst({ where: { id, userId }, include: { question: { include: { options: true } } } });
    if (!item?.question) throw AppError.notFound('Review item not found');
    return item;
  }

  private score(q: NonNullable<Awaited<ReturnType<ReviewService['owned']>>['question']>, optionIds: string[]) {
    const scorable = [{ id: q.id, type: q.type as QuestionType, points: 1, options: q.options.map((o) => ({ id: o.id, isCorrect: o.isCorrect })) }];
    const problems = answerProblems({ [q.id]: optionIds }, scorable);
    if (problems.length > 0) throw AppError.validation('Answer is malformed', { optionIds: problems });
    const r = scoreAttempt(scorable, { [q.id]: optionIds }).results[0]!;
    return { correct: r.correct, correctOptionIds: r.correctOptionIds };
  }

  private hint(q: NonNullable<Awaited<ReturnType<ReviewService['owned']>>['question']>, optionIds: string[]) {
    const why = q.options.filter((o) => optionIds.includes(o.id) && !o.isCorrect && o.feedbackHtml).map((o) => o.feedbackHtml!);
    return { hintHtml: q.hintHtml, whyHtml: why };
  }
}
