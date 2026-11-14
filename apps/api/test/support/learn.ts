import { randomUUID } from 'node:crypto';
import { AccessAdminService } from '../../src/modules/academy/services/access-admin.service.js';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import type { TestApp } from './app.js';
import { FIXTURE_DIR } from './content.js';
import { createLearner, get, loginCookie, post } from './http.js';

export const BASE = '/api/v1/learn/courses/demo-course';

export async function publishFixture(t: TestApp, dir = FIXTURE_DIR) {
  await t.app.get(PublishService, { strict: false }).publish(dir);
}

/** Creates a learner, optionally grants the demo course, and returns an authenticated session cookie. */
export async function learnerWithAccess(t: TestApp, email: string, grant = true, options: { displayName?: string } = {}) {
  const { userId } = await createLearner(t, email, options);
  if (grant) await t.app.get(AccessAdminService, { strict: false }).grant(userId, 'demo-course', 'test');
  const cookie = await loginCookie(t, email);
  return { userId, cookie };
}

export const getAs = (t: TestApp, cookie: string, path: string) => get(t.app, path).set('Cookie', cookie);
export const postAs = (t: TestApp, cookie: string, path: string) => post(t.app, path).set('Cookie', cookie);

/** Answers built from the DATABASE (the API never reveals correct answers before submission). */
export async function answersFor(t: TestApp, lessonVersionId: string, mode: 'correct' | 'wrong') {
  const questions = await t.prisma.question.findMany({
    where: { assessment: { lessonVersionId } },
    include: { options: { orderBy: { position: 'asc' } } },
  });
  const out: Record<string, string[]> = {};
  for (const q of questions) {
    const correct = q.options.filter((o) => o.isCorrect).map((o) => o.id);
    const wrong = q.options.filter((o) => !o.isCorrect).map((o) => o.id);
    out[q.id] = mode === 'correct' ? correct : q.type === 'multiple_select' ? [wrong[0]!] : [wrong[0]!];
  }
  return out;
}

export async function currentVersionId(t: TestApp, lessonSlug: string): Promise<string> {
  const v = await t.prisma.lessonVersion.findFirstOrThrow({ where: { lesson: { slug: lessonSlug } }, orderBy: { version: 'desc' } });
  return v.id;
}

export const attemptBody = (lessonVersionId: string, answers: unknown, id = randomUUID()) => ({ id, lessonVersionId, answers });

/** Drive a lesson to completion through the API. */
export async function completeLesson(t: TestApp, cookie: string, lessonSlug: string) {
  await postAs(t, cookie, `${BASE}/lessons/${lessonSlug}/progress`).send({ action: 'viewed' }).expect(200);
  const versionId = await currentVersionId(t, lessonSlug);
  if (await t.prisma.assessment.count({ where: { lessonVersionId: versionId } })) {
    const answers = await answersFor(t, versionId, 'correct');
    await postAs(t, cookie, `${BASE}/lessons/${lessonSlug}/assessment/attempts`).send(attemptBody(versionId, answers)).expect(201);
  }
  return postAs(t, cookie, `${BASE}/lessons/${lessonSlug}/progress`).send({ action: 'understood' }).expect(200);
}

/** Marks every guided session step done straight in the database, for tests whose subject is not the step flow (slice E7). */
export async function markStepsDone(t: TestApp, sessionId: string) {
  const at = new Date();
  await t.prisma.studySession.update({ where: { id: sessionId }, data: { planDoneAt: at, focusDoneAt: at, checkDoneAt: at, reflectDoneAt: at } });
}

/** Gives a learner `n` completed study sessions, the evidence that opens journey tools (journal at 1, method trial at 3). */
export async function completeSessions(t: TestApp, userId: string, n: number) {
  const at = new Date();
  await t.prisma.studySession.createMany({ data: Array.from({ length: n }, () => ({ userId, status: 'completed', startedAt: at, endedAt: at, planDoneAt: at, focusDoneAt: at, checkDoneAt: at, reflectDoneAt: at })) });
}
