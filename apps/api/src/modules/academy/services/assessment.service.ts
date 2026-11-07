import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { dueAfterBox } from '../domain/study.js';
import { answerProblems, hasPassed, isScored, scoreAttempt, type Answers, type QuestionType, type ScorableQuestion } from '../domain/scoring.js';
import { LearnerRepository } from '../repositories/learner.repository.js';
import { LearnerContextService } from './learner-context.service.js';
import { LearnerService } from './learner.service.js';

interface StoredQuestionResult {
  questionId: string; correct: boolean; selectedOptionIds: string[]; correctOptionIds: string[];
  explanationHtml: string; sectionRef: string; outcomeRefs: number[];
  /** Added with the feedback model (docs 03 §10); absent on attempts stored before it. */
  hintHtml?: string | null; optionFeedback?: { optionId: string; html: string }[];
}

type GateInfo = Awaited<ReturnType<LearnerRepository['gateInfo']>>;
type AttemptRow = { id: string; assessmentId: string; lessonVersionId: string; score: number; maxScore: number; percent: number; passed: boolean; results: unknown; createdAt: Date };

/**
 * THE rule for what an attempt may disclose (docs 03 §4, §10). Correct answers and the
 * full explanation of a MISSED question leave the server only when:
 *  - the attempt passed (the quiz is done), or
 *  - the learner has made 2 or more attempts at this assessment, or used every allowed attempt, or
 *  - the learner explicitly asked to see the answer for this attempt (recorded in attempt_reveals).
 * Until then a missed question exposes only: what was chosen, the misconception behind the
 * chosen option, a hint and the section to re-read.
 */
export function mayReveal(a: { id: string; assessmentId: string; passed: boolean }, gate: GateInfo): boolean {
  if (a.passed || gate.revealed.has(a.id)) return true;
  const count = gate.counts.get(a.assessmentId) ?? 0;
  const allowed = gate.allowed.get(a.assessmentId) ?? null;
  return count >= 2 || (allowed !== null && count >= allowed);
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
    // explain_why is reflection evidence: it is not part of an attempt and never scored (doc 11 Part 4).
    const questions: ScorableQuestion[] = assessment.questions.filter((q) => isScored(q.type)).map((q) => ({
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
      if (existing) return this.replayOrConflict(existing, userId, tx);

      if (assessment.attemptsAllowed !== null && (await this.repo.countAttempts(userId, assessment.id, tx)) >= assessment.attemptsAllowed) {
        throw AppError.conflict('No attempts remaining for this assessment');
      }

      const priorAttempts = await this.repo.countAttempts(userId, assessment.id, tx);
      const scored = scoreAttempt(questions, answers);
      const passed = hasPassed(scored.percent, assessment.passMarkPercent);
      const byId = new Map(assessment.questions.map((q) => [q.id, q]));
      const results: StoredQuestionResult[] = scored.results.map((r) => {
        const q = byId.get(r.questionId)!;
        const optionFeedback = q.options
          .filter((o) => r.selectedOptionIds.includes(o.id) && !o.isCorrect && o.feedbackHtml)
          .map((o) => ({ optionId: o.id, html: o.feedbackHtml! }));
        return { questionId: r.questionId, correct: r.correct, selectedOptionIds: r.selectedOptionIds, correctOptionIds: r.correctOptionIds,
          explanationHtml: q.explanationHtml, sectionRef: q.sectionRef, outcomeRefs: q.outcomeRefs as number[], hintHtml: q.hintHtml, optionFeedback };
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
        if (winner) return this.replayOrConflict(winner, userId, tx);
      }

      // Spaced review (G5): questions missed on the FIRST attempt enter the learner's review queue (Leitner box 1).
      if (priorAttempts === 0) {
        const missed = scored.results.filter((r) => !r.correct).map((r) => r.questionId);
        if (missed.length > 0) {
          await tx.reviewItem.createMany({ data: missed.map((questionId) => ({ userId, questionId, box: 1, dueAt: dueAfterBox(1, new Date()), lastResult: 'missed' })), skipDuplicates: true });
        }
      }

      if (passed) await this.repo.addEvent(userId, lessonId, assessment.lessonVersion.id, 'assessment_passed', tx);
      const row = await this.repo.getProgress(userId, lessonId, tx);
      const latest = (await this.repo.findLesson((await this.context.requireCourse(userId, courseSlug)).id, lessonSlug, tx))?.versions[0];
      await this.learner.maybeComplete(userId, lessonId, latest?.id ?? assessment.lessonVersion.id, latest?.assessment?.id ?? null, row, tx);

      const saved = (await this.repo.findAttempt(input.id, tx))!;
      return { attempt: await this.viewOne(saved, userId, tx), replayed: false };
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
    const gate = await this.repo.gateInfo(userId, ids);
    return { items: items.map((a) => this.view(a, gate)), page: { limit, offset, total } };
  }

  private async replayOrConflict(existing: { userId: string } & AttemptRow, userId: string, db: Parameters<LearnerRepository['gateInfo']>[2]) {
    // The id is a client-chosen idempotency key. Someone ELSE's attempt must never be returned.
    if (existing.userId !== userId) throw AppError.conflict('Attempt id already in use');
    return { attempt: await this.viewOne(existing, userId, db), replayed: true };
  }

  private async viewOne(a: AttemptRow, userId: string, db: Parameters<LearnerRepository['gateInfo']>[2]) {
    return this.view(a, await this.repo.gateInfo(userId, [a.assessmentId], db));
  }

  /** "Show the answer": records the reveal against the attempt (append-only), then returns the now-open view. */
  async reveal(userId: string, courseSlug: string, lessonSlug: string, attemptId: string) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const entry = ctx.flat.find((f) => f.lesson.slug === lessonSlug);
    if (!entry) throw AppError.notFound('Lesson not found');
    this.learner.assertOpen(ctx, entry.lesson.id);
    const attempt = await this.repo.findAttempt(attemptId, this.prisma);
    const ids = (await this.repo.assessmentIdsForLesson(entry.lesson.id)).map((x) => x.id);
    // 404 for someone else's attempt or another lesson's: do not reveal that it exists.
    if (!attempt || attempt.userId !== userId || !ids.includes(attempt.assessmentId)) throw AppError.notFound('Attempt not found');
    await this.repo.createReveal(attempt.id, userId);
    return { attempt: await this.viewOne(attempt, userId, this.prisma) };
  }

  private view(a: AttemptRow, gate: GateInfo) {
    const open = mayReveal(a, gate);
    const stored = a.results as StoredQuestionResult[];
    return {
      id: a.id, lessonVersionId: a.lessonVersionId, score: a.score, maxScore: a.maxScore, percent: a.percent, passed: a.passed,
      createdAt: a.createdAt.toISOString(),
      number: gate.ordinal.get(a.id) ?? 1,
      revealed: open,
      /** True when the learner could still choose to look at the answers (nothing is open yet and something was missed). */
      canReveal: !open && stored.some((q) => !q.correct),
      questions: stored.map((q) => {
        if (q.correct || open) {
          return { questionId: q.questionId, correct: q.correct, selectedOptionIds: q.selectedOptionIds, correctOptionIds: q.correctOptionIds,
            explanationHtml: q.explanationHtml, sectionRef: q.sectionRef, outcomeRefs: q.outcomeRefs,
            hintHtml: q.hintHtml ?? null, optionFeedback: q.optionFeedback ?? [] };
        }
        // Missed and not yet revealed: NO correctOptionIds, NO explanation (it states the answer).
        return { questionId: q.questionId, correct: false, selectedOptionIds: q.selectedOptionIds, sectionRef: q.sectionRef, outcomeRefs: q.outcomeRefs,
          hintHtml: q.hintHtml ?? null, optionFeedback: q.optionFeedback ?? [] };
      }),
    };
  }

  /**
   * explain_why (doc 11 Part 4): the learner writes an explanation; the model answer is then shown and they
   * self-rate. This is REFLECTION EVIDENCE ONLY: it never touches an attempt, a score or lesson completion.
   */
  async reflect(userId: string, courseSlug: string, lessonSlug: string, input: { questionId: string; response: string }) {
    const { version } = await this.resolve(userId, courseSlug, lessonSlug);
    const q = await this.prisma.question.findFirst({ where: { id: input.questionId, type: 'explain_why', assessment: { lessonVersionId: version.id } } });
    if (!q) throw AppError.notFound('Question not found');
    const response = input.response.trim();
    if (!response) throw AppError.validation('Write your explanation first', { response: ['required'] });
    const r = await this.prisma.reflectionResponse.create({ data: { userId, questionId: q.id, response } });
    return { id: r.id, questionId: q.id, modelAnswerHtml: q.explanationHtml, selfRating: null };
  }

  async rateReflection(userId: string, id: string, selfRating: 'got_it' | 'partly' | 'not_yet') {
    const r = await this.prisma.reflectionResponse.findFirst({ where: { id, userId }, include: { question: true } });
    if (!r) throw AppError.notFound('Reflection not found');
    await this.prisma.reflectionResponse.update({ where: { id }, data: { selfRating } });
    return { id, questionId: r.questionId, modelAnswerHtml: r.question.explanationHtml, selfRating };
  }
}
