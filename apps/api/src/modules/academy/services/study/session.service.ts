import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { blockRange, blockState, finishDecision, focusStepUnlocked, inRange, rangeMessage, remainingMs, type BlockTimes } from '../../domain/study.js';
import { LearnerService } from '../learner.service.js';
import { PreferencesService } from './preferences.service.js';

type Tx = Prisma.TransactionClient;
const isUniqueViolation = (e: unknown) => typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';

export const SESSION_STEPS = ['plan', 'focus', 'check', 'reflect'] as const;
export type SessionStep = (typeof SESSION_STEPS)[number];
const STEP_COLUMN = { plan: 'planDoneAt', focus: 'focusDoneAt', check: 'checkDoneAt', reflect: 'reflectDoneAt' } as const;

export interface PlanInput { lessonId?: string; courseSlug?: string; goalText?: string; outcomeKeys?: number[]; plannedMinutes?: number; methodId?: string }

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService, private readonly prefs: PreferencesService, private readonly learner: LearnerService) {}

  // ---- sessions ----------------------------------------------------------
  async plan(userId: string, input: PlanInput) {
    let courseId: string | undefined; let lessonId: string | undefined;
    if (input.lessonId) {
      const l = await this.prisma.lesson.findFirst({ where: { id: input.lessonId, course: { enrolments: { some: { userId, revokedAt: null } } } }, select: { id: true, courseId: true } });
      if (!l) throw AppError.notFound('Lesson not found');
      lessonId = l.id; courseId = l.courseId;
    } else if (input.courseSlug) {
      const c = await this.prisma.course.findFirst({ where: { slug: input.courseSlug, enrolments: { some: { userId, revokedAt: null } } }, select: { id: true } });
      if (!c) throw AppError.notFound('Course not found');
      courseId = c.id;
    }
    if (input.methodId && !(await this.prisma.studyMethod.findUnique({ where: { id: input.methodId } }))) throw AppError.validation('Unknown study method', { methodId: ['unknown method'] });
    const s = await this.prisma.studySession.create({
      data: { userId, courseId, lessonId, goalText: (input.goalText ?? '').trim(), outcomeKeys: input.outcomeKeys ?? [], plannedMinutes: input.plannedMinutes ?? 25, methodId: input.methodId },
    });
    return this.get(userId, s.id);
  }

  async get(userId: string, id: string) {
    const s = await this.owned(userId, id);
    return this.view(s);
  }

  async list(userId: string, limit = 20) {
    const rows = await this.prisma.studySession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit, include: SESSION_INCLUDE });
    return { items: await Promise.all(rows.map((r) => this.view(r))) };
  }

  /** planned -> active. Idempotent while active. */
  start(userId: string, id: string) { return this.transition(userId, id, 'active'); }
  complete(userId: string, id: string, understood = false) { return this.transition(userId, id, 'completed', understood); }
  /** No penalty: abandoning only closes the session and any open block. */
  abandon(userId: string, id: string) { return this.transition(userId, id, 'abandoned'); }

  private async transition(userId: string, id: string, to: 'active' | 'completed' | 'abandoned', understood = false) {
    // Read before the transaction: building the lesson-lock view is several queries and must not hold the session row lock.
    const lessonId = to === 'completed' ? (await this.prisma.studySession.findFirst({ where: { id, userId }, select: { lessonId: true } }))?.lessonId ?? null : null;
    const lessonOpen = lessonId ? await this.learner.isLessonOpen(userId, lessonId) : false;
    await this.prisma.$transaction(async (tx) => {
      await this.lockSession(tx, userId, id);
      const s = await tx.studySession.findFirstOrThrow({ where: { id, userId } });
      const now = new Date();
      if (s.status === to) {
        // Idempotent. A repeated log may still bring new evidence (the learner ticks "I could explain this" on the Done screen):
        // it lands through the same shared rule, which sets each fact once, so a plain retry changes nothing.
        if (to === 'completed' && understood && s.lessonId && lessonOpen) await this.learner.recordFromSession(userId, s.lessonId, { understood }, tx);
        return;
      }
      if (to === 'completed') {
        // Steps run in order (slice E7): a session is logged only after Plan, Focus, Check and Reflect are each done.
        const missing = SESSION_STEPS.find((k) => !s[STEP_COLUMN[k]]);
        if (missing) throw AppError.conflict(`Finish the ${missing} step first`, { step: missing });
      }
      const allowed: Record<string, string[]> = { active: ['planned'], completed: ['planned', 'active'], abandoned: ['planned', 'active'] };
      if (!allowed[to]!.includes(s.status)) throw AppError.conflict(`A ${s.status} session cannot become ${to}`);
      if (to !== 'active') await tx.focusBlock.updateMany({ where: { sessionId: id, userId, completedAt: null, cancelledAt: null }, data: { cancelledAt: now } });
      await tx.studySession.update({ where: { id }, data: to === 'active' ? { status: 'active', startedAt: s.startedAt ?? now } : { status: to, startedAt: s.startedAt ?? now, endedAt: now } });
      // Logging a session for a lesson counts as viewing it, and the Reflect box as understanding it; the shared rule may then complete it. Lock order: session (above), then progress.
      if (to === 'completed' && s.lessonId && lessonOpen) await this.learner.recordFromSession(userId, s.lessonId, { understood }, tx);
    });
    return this.get(userId, id);
  }

  /**
   * Record one guided step (slice E7). The server decides: the step must come after the one before it, and the evidence has to
   * exist (a goal or lesson; a completed focus block, finish-early included; a submitted lesson check, or none to submit; a saved
   * journal line). Idempotent: a step already done answers 200 unchanged. Never writes for a session that has ended.
   */
  async completeStep(userId: string, id: string, step: SessionStep) {
    await this.prisma.$transaction(async (tx) => {
      await this.lockSession(tx, userId, id);
      const s = await tx.studySession.findFirstOrThrow({ where: { id, userId } });
      if (s.status === 'completed' || s.status === 'abandoned') throw AppError.conflict('This session has ended');
      if (s[STEP_COLUMN[step]]) return;
      const before = SESSION_STEPS[SESSION_STEPS.indexOf(step) - 1];
      if (before && !s[STEP_COLUMN[before]]) throw AppError.conflict(`Finish the ${before} step first`, { step: before });
      if (step === 'plan' && !s.lessonId && !s.goalText.trim()) throw AppError.conflict('Add a goal or pick a lesson first', { step });
      if (step === 'focus' && !focusStepUnlocked(await tx.focusBlock.count({ where: { sessionId: id, userId, kind: 'focus', completedAt: { not: null } } }))) throw AppError.conflict('Complete a focus block first', { step });
      if (step === 'check' && s.lessonId) {
        const hasCheck = (await tx.assessment.count({ where: { lessonVersion: { lessonId: s.lessonId } } })) > 0;
        const submitted = hasCheck && (await tx.assessmentAttempt.count({ where: { userId, createdAt: { gte: s.startedAt ?? s.createdAt }, assessment: { lessonVersion: { lessonId: s.lessonId } } } })) > 0;
        if (hasCheck && !submitted) throw AppError.conflict('Submit the lesson check first', { step });
      } // no lesson, or a lesson without a check: nothing to submit, the step is complete
      if (step === 'reflect' && (await tx.journalEntry.count({ where: { userId, sessionId: id, deletedAt: null } })) === 0) throw AppError.conflict('Save your journal line first', { step });
      await tx.studySession.update({ where: { id }, data: { [STEP_COLUMN[step]]: new Date() } });
    });
    return this.get(userId, id);
  }

  /**
   * "How clear was this lesson?" (1-5). Allowed once the session is completed; set ONCE: repeating the same rating is
   * a no-op (idempotent retry), a different one is a 409 so a double-tap or a second device cannot silently overwrite it.
   */
  async rateClarity(userId: string, id: string, rating: number) {
    await this.prisma.$transaction(async (tx) => {
      await this.lockSession(tx, userId, id);
      const s = await tx.studySession.findFirstOrThrow({ where: { id, userId } });
      if (s.status !== 'completed') throw AppError.conflict('Rate the lesson after the session is logged');
      if (s.clarityRating === rating) return;
      if (s.clarityRating !== null) throw AppError.conflict('This session already has a clarity rating');
      await tx.studySession.update({ where: { id }, data: { clarityRating: rating } });
    });
    return this.get(userId, id);
  }

  // ---- focus blocks (server authoritative) --------------------------------
  async startBlock(userId: string, sessionId: string, input: { kind: 'focus' | 'break'; minutes?: number }) {
    const range = blockRange(input.kind);
    const timers = await this.prefs.timers(userId);
    const minutes = input.minutes ?? (input.kind === 'focus' ? timers.focusMinutes : timers.breakMinutes);
    if (!inRange(minutes, range)) throw AppError.validationFields('Unsupported block length', { minutes: [rangeMessage(range)] });
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockSession(tx, userId, sessionId);
        const session = await tx.studySession.findFirstOrThrow({ where: { id: sessionId, userId } });
        if (session.status === 'completed' || session.status === 'abandoned') throw AppError.conflict('This session has ended');
        const now = new Date();
        const open = await tx.focusBlock.findFirst({ where: { userId, completedAt: null, cancelledAt: null } });
        if (open) {
          if (open.sessionId === sessionId && open.kind === input.kind) return this.blockView(open, now); // double tap / retry
          if (blockState(open) === 'running' && remainingMs(open, now) === 0) {
            await tx.focusBlock.update({ where: { id: open.id }, data: { completedAt: open.plannedEndAt } }); // expired and forgotten: close it
          } else {
            throw AppError.conflict('Another focus block is already running (maybe on another device)', { block: this.blockView(open, now) });
          }
        }
        if (session.status === 'planned') await tx.studySession.update({ where: { id: sessionId }, data: { status: 'active', startedAt: now } });
        const b = await tx.focusBlock.create({ data: { sessionId, userId, kind: input.kind, startedAt: now, plannedEndAt: new Date(now.getTime() + minutes * 60_000) } });
        return this.blockView(b, now);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw AppError.conflict('Another focus block is already running (maybe on another device)'); // lost a race on the partial unique index
      throw e;
    }
  }

  pause(userId: string, blockId: string) {
    return this.mutateBlock(userId, blockId, (b, now) => {
      const st = blockState(b);
      if (st === 'paused') return null;
      if (st !== 'running') throw AppError.conflict(`A ${st} block cannot be paused`);
      if (remainingMs(b, now) === 0) throw AppError.conflict('This block has finished; complete it');
      return { pausedAt: now };
    });
  }

  resume(userId: string, blockId: string) {
    return this.mutateBlock(userId, blockId, (b, now) => {
      const st = blockState(b);
      if (st === 'running') return null;
      if (st !== 'paused') throw AppError.conflict(`A ${st} block cannot be resumed`);
      const delta = now.getTime() - b.pausedAt!.getTime();
      return { pausedAt: null, plannedEndAt: new Date(b.plannedEndAt.getTime() + delta), pausedTotalMs: { increment: delta } };
    });
  }

  cancel(userId: string, blockId: string) {
    return this.mutateBlock(userId, blockId, (b, now) => {
      const st = blockState(b);
      if (st === 'cancelled') return null;
      if (st === 'completed') throw AppError.conflict('A completed block cannot be cancelled');
      return { cancelledAt: now };
    });
  }

  /**
   * "I'm done" (ADR-0024): end a running or paused block now with the real minutes, or cancel it when under a minute was
   * focused. Idempotent: an already completed or cancelled block answers 200 with its current view. The row lock in
   * mutateBlock queues two devices. Breaks work the same and count nowhere, as before.
   */
  async finish(userId: string, blockId: string) {
    const view = await this.mutateBlock(userId, blockId, (b, now) => {
      const d = finishDecision({ ...b, pausedTotalMs: Number(b.pausedTotalMs) }, now);
      if (d.kind === 'noop') return null;
      return d.kind === 'completed' ? { completedAt: d.completedAt } : { cancelledAt: d.cancelledAt };
    });
    return { ...view, outcome: view.state === 'cancelled' ? ('cancelled' as const) : ('completed' as const) };
  }

  async currentBlock(userId: string) {
    const b = await this.prisma.focusBlock.findFirst({ where: { userId, completedAt: null, cancelledAt: null } });
    return { block: b ? this.blockView(b, new Date()) : null, serverNow: new Date().toISOString() };
  }

  // ---- helpers -------------------------------------------------------------
  private async mutateBlock(userId: string, blockId: string, fn: (b: BlockTimes & { pausedTotalMs: bigint }, now: Date) => Prisma.FocusBlockUpdateInput | null) {
    return this.prisma.$transaction(async (tx) => {
      // Row lock: two devices acting on the same block queue here.
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM academy.focus_blocks WHERE id = ${blockId}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
      if (locked.length === 0) throw AppError.notFound('Block not found');
      const b = await tx.focusBlock.findUniqueOrThrow({ where: { id: blockId } });
      const now = new Date();
      const change = fn(b, now);
      const next = change ? await tx.focusBlock.update({ where: { id: blockId }, data: change }) : b;
      return this.blockView(next, now);
    });
  }

  private async lockSession(tx: Tx, userId: string, id: string) {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM academy.study_sessions WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
    if (rows.length === 0) throw AppError.notFound('Session not found');
  }

  private async owned(userId: string, id: string) {
    const s = await this.prisma.studySession.findFirst({ where: { id, userId }, include: SESSION_INCLUDE });
    if (!s) throw AppError.notFound('Session not found');
    return s;
  }

  blockView(b: BlockTimes & { id: string; sessionId: string; kind: string; pausedTotalMs: bigint }, now: Date) {
    return {
      id: b.id, sessionId: b.sessionId, kind: b.kind, state: blockState(b),
      startedAt: b.startedAt.toISOString(), plannedEndAt: b.plannedEndAt.toISOString(),
      pausedAt: b.pausedAt?.toISOString() ?? null, pausedTotalMs: Number(b.pausedTotalMs),
      remainingMs: blockState(b) === 'running' || blockState(b) === 'paused' ? remainingMs(b, now) : 0,
      serverNow: now.toISOString(),
    };
  }

  /** Session + recap (goal, method, focus blocks, quiz results during the session). */
  private async view(s: Awaited<ReturnType<SessionService['owned']>>) {
    const now = new Date();
    const open = s.blocks.find((b) => !b.completedAt && !b.cancelledAt);
    const focusDone = s.blocks.filter((b) => b.kind === 'focus' && b.completedAt);
    const from = s.startedAt ?? s.createdAt;
    const attempts = s.lessonId
      ? await this.prisma.assessmentAttempt.findMany({ where: { userId: s.userId, createdAt: { gte: from, lte: s.endedAt ?? now }, assessment: { lessonVersion: { lessonId: s.lessonId } } }, orderBy: { createdAt: 'asc' }, select: { percent: true, passed: true } })
      : [];
    const lesson = s.lessonId ? await this.prisma.lesson.findUnique({ where: { id: s.lessonId }, select: { slug: true, title: true, course: { select: { slug: true } }, progress: { where: { userId: s.userId }, select: { status: true, firstViewedAt: true, understoodAt: true } } } }) : null;
    const p = lesson?.progress[0];
    return {
      /** The lesson this session was for, and where it stands: Done shows it and links to the finish checklist when it is not completed. */
      lesson: lesson ? { courseSlug: lesson.course.slug, slug: lesson.slug, title: lesson.title, viewed: !!p?.firstViewedAt, understood: !!p?.understoodAt, completed: p?.status === 'completed' } : null,
      id: s.id, status: s.status, goalText: s.goalText, outcomeKeys: s.outcomeKeys, plannedMinutes: s.plannedMinutes,
      lessonId: s.lessonId, courseId: s.courseId, method: s.method ? { id: s.method.id, slug: s.method.slug, name: s.method.name } : null,
      steps: { plan: !!s.planDoneAt, focus: !!s.focusDoneAt, check: !!s.checkDoneAt, reflect: !!s.reflectDoneAt },
      /** The step the learner is on: the first one not done, or "done" once all four are (reload restores it). */
      step: SESSION_STEPS.find((k) => !s[STEP_COLUMN[k]]) ?? 'done',
      /** What the learner may do next, decided here (never on the client): `focus` = the Focus step can be completed ("check me"). */
      unlocked: { focus: !!s.focusDoneAt || focusStepUnlocked(focusDone.length) },
      clarityRating: s.clarityRating, createdAt: s.createdAt.toISOString(), startedAt: s.startedAt?.toISOString() ?? null, endedAt: s.endedAt?.toISOString() ?? null,
      activeBlock: open ? this.blockView(open, now) : null,
      recap: {
        focusBlocksCompleted: focusDone.length,
        focusMinutes: Math.round(focusDone.reduce((n, b) => n + (b.completedAt!.getTime() - b.startedAt.getTime() - Number(b.pausedTotalMs)), 0) / 60_000),
        quiz: attempts.length === 0 ? null : { attempts: attempts.length, passed: attempts.some((a) => a.passed), bestPercent: Math.max(...attempts.map((a) => a.percent)) },
      },
    };
  }
}

const SESSION_INCLUDE = { method: true, blocks: { orderBy: { startedAt: 'asc' as const } } } satisfies Prisma.StudySessionInclude;
