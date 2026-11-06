import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { answerProblems, hasPassed, scoreAttempt, type Answers, type QuestionType, type ScorableQuestion } from '../domain/scoring.js';
import { LearnerRepository } from '../repositories/learner.repository.js';
import { LearnerContextService } from './learner-context.service.js';
import { LearnerService } from './learner.service.js';

interface StoredQuestionResult {
  questionId: string; correct: boolean; selectedOptionIds: string[]; correctOptionIds: string[];
  explanationHtml: string; sectionRef: string; outcomeRefs: number[];
}

@Injectable()
export class AssessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: LearnerRepository,
    private readonly context: LearnerContextService,
    private readonly learner: LearnerService,
  ) {}

  /** Resolve (and authorise) a lesson for the learner; 404 if not enrolled, 409 if locked. */
  private async resolve(userId: string, courseSlug: string, lessonSlug: string) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const entry = ctx.flat.find((f) => f.lesson.slug === lessonSlug);
    if (!entry) throw AppError.notFound('Lesson not found');
    this.learner.assertOpen(ctx, entry.lesson.id);
    const lesson = await this.repo.findLesson(course.id, lessonSlug);
    const version = lesson?.versions[0];
    if (!lesson || !version?.assessment) throw AppError.notFound('This lesson has no assessment');
    return { lessonId: lesson.id, version, assessmentId: version.assessment.id };
  }

  /** Questions WITHOUT answers or explanations (those are revealed only after submission). */
  async questions(userId: string, courseSlug: string, lessonSlug: string) {
    const { version, assessmentId } = await this.resolve(userId, courseSlug, lessonSlug);
    const a = await this.repo.assessmentForScoring(version.id);
    if (!a) throw AppError.notFound('This lesson has no assessment');
    const used = await this.repo.countAttempts(userId, assessmentId, this.prisma);
    return {
      lessonVersionId: version.id,
      passMarkPercent: a.passMarkPercent,
      attemptsAllowed: a.attemptsAllowed,
      attemptsUsed: used,
      shuffleOptions: a.shuffleOptions,
      questions: a.questions.map((q) => ({
        id: q.id, position: q.position, type: q.type, points: q.points, promptHtml: q.promptHtml,
        options: q.options.map((o) => ({ id: o.id, labelHtml: o.labelHtml })), // no isCorrect
      })),
    };
  }

  async submit(userId: string, courseSlug: string, lessonSlug: string, input: { id: string; lessonVersionId: string; answers: unknown }) {
    const { lessonId } = await this.resolve(userId, courseSlug, lessonSlug);

    // Score against the version the learner was SHOWN (immutable), not necessarily the latest.
    const assessment = await this.repo.assessmentForScoring(input.lessonVersionId);
    if (!assessment || assessment.lessonVersion.lessonId !== lessonId) throw AppError.validation('Unknown assessment version for this lesson');
    const questions: ScorableQuestion[] = assessment.questions.map((q) => ({
      id: q.id, type: q.type as QuestionType, points: q.points, options: q.options.map((o) => ({ id: o.id, isCorrect: o.isCorrect })),
    }));
    const problems = answerProblems(input.answers, questions);
    if (problems.length > 0) throw AppError.validation('Answers are malformed', { answers: problems });
    const answers = input.answers as Answers;

    return this.prisma.$transaction(async (tx) => {
      // Lock first: concurrent submissions by this learner for this lesson queue here,
      // so the attempt-limit check, the insert and completion all see consistent data.
      await this.repo.ensureProgress(userId, lessonId, tx);
      await this.repo.lockProgress(userId, lessonId, tx);

      const existing = await this.repo.findAttempt(input.id, tx);
      if (existing) return this.replayOrConflict(existing, userId);

      if (assessment.attemptsAllowed !== null && (await this.repo.countAttempts(userId, assessment.id, tx)) >= assessment.attemptsAllowed) {
        throw AppError.conflict('No attempts remaining for this assessment');
      }

      const scored = scoreAttempt(questions, answers);
      const passed = hasPassed(scored.percent, assessment.passMarkPercent);
      const byId = new Map(assessment.questions.map((q) => [q.id, q]));
      const results: StoredQuestionResult[] = scored.results.map((r) => {
        const q = byId.get(r.questionId)!;
        return { questionId: r.questionId, correct: r.correct, selectedOptionIds: r.selectedOptionIds, correctOptionIds: r.correctOptionIds,
          explanationHtml: q.explanationHtml, sectionRef: q.sectionRef, outcomeRefs: q.outcomeRefs as number[] };
      });

      // ON CONFLICT DO NOTHING instead of catching P2002: in Postgres a failed statement
      // aborts the whole transaction, so a caught unique violation could not be followed
      // by another query. count === 0 means "this id already exists" (a lost race).
      const inserted = await this.repo.createAttempt({
        id: input.id, userId, assessmentId: assessment.id, lessonVersionId: assessment.lessonVersion.id,
        answers: answers as Prisma.InputJsonValue, score: scored.score, maxScore: scored.maxScore, percent: scored.percent, passed,
        results: results as unknown as Prisma.InputJsonValue,
      }, tx);
      if (inserted.count === 0) {
        const winner = await this.repo.findAttempt(input.id, tx);
        if (winner) return this.replayOrConflict(winner, userId);
      }

      if (passed) await this.repo.addEvent(userId, lessonId, assessment.lessonVersion.id, 'assessment_passed', tx);
      const row = await this.repo.getProgress(userId, lessonId, tx);
      const latest = (await this.repo.findLesson((await this.context.requireCourse(userId, courseSlug)).id, lessonSlug, tx))?.versions[0];
      await this.learner.maybeComplete(userId, lessonId, latest?.id ?? assessment.lessonVersion.id, latest?.assessment?.id ?? null, row, tx);

      const saved = (await this.repo.findAttempt(input.id, tx))!;
      return { attempt: this.view(saved), replayed: false };
    });
  }

  async history(userId: string, courseSlug: string, lessonSlug: string, limit: number, offset: number) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const entry = ctx.flat.find((f) => f.lesson.slug === lessonSlug);
    if (!entry) throw AppError.notFound('Lesson not found');
    this.learner.assertOpen(ctx, entry.lesson.id);
    const ids = (await this.repo.assessmentIdsForLesson(entry.lesson.id)).map((a) => a.id);
    const { items, total } = await this.repo.listAttempts(userId, ids, limit, offset);
    return { items: items.map((a) => this.view(a)), page: { limit, offset, total } };
  }

  private replayOrConflict(existing: { userId: string } & Parameters<AssessmentService['view']>[0], userId: string) {
    // The id is a client-chosen idempotency key. Someone ELSE's attempt must never be returned.
    if (existing.userId !== userId) throw AppError.conflict('Attempt id already in use');
    return { attempt: this.view(existing), replayed: true };
  }

  private view(a: { id: string; lessonVersionId: string; score: number; maxScore: number; percent: number; passed: boolean; results: unknown; createdAt: Date }) {
    return {
      id: a.id, lessonVersionId: a.lessonVersionId, score: a.score, maxScore: a.maxScore, percent: a.percent, passed: a.passed,
      createdAt: a.createdAt.toISOString(), questions: a.results as StoredQuestionResult[],
    };
  }
}
