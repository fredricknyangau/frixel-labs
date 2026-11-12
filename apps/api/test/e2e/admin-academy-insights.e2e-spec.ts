import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie } from '../support/http.js';
import { answersFor, attemptBody, BASE, completeLesson, currentVersionId, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff, type Staff } from '../support/staff.js';

const A = '/api/v1/admin/academy/insights';
let t: TestApp;
let admin: Staff;
let instructor: Staff;
let ada: { userId: string; cookie: string };
let bea: { userId: string; cookie: string };

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  await resetDatabase(t.prisma);
  await publishFixture(t);
  admin = await createStaff(t, 'ins-admin@example.com', 'admin');
  instructor = await createStaff(t, 'ins-inst@example.com', 'instructor');
  // Ada finishes lesson A (quiz passed). Bea opens it and fails the quiz (pass mark 100).
  ada = await learnerWithAccess(t, 'ins-ada@example.com', true, { displayName: 'Ada' });
  await completeLesson(t, ada.cookie, 'lesson-a');
  bea = await learnerWithAccess(t, 'ins-bea@example.com', true, { displayName: 'Bea' });
  await postAs(t, bea.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
  const versionId = await currentVersionId(t, 'lesson-a');
  await postAs(t, bea.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, await answersFor(t, versionId, 'wrong'))).expect(201);
});

const as = (s: Staff, path: string) => get(t.app, `${A}${path}`).set('Cookie', s.cookie);
const ROUTES = ['/lessons?course=demo-course', '/questions?course=demo-course'];

describe('authorisation', () => {
  it.each(ROUTES)('%s: 401 without a session, 403 for a learner, 200 for instructor and admin', async (route) => {
    await get(t.app, `${A}${route}`).expect(401);
    await createLearner(t, 'ins-learner@example.com');
    const learner = await loginCookie(t, 'ins-learner@example.com');
    await get(t.app, `${A}${route}`).set('Cookie', learner).expect(403);
    await as(instructor, route).expect(200);
    const res = await as(admin, route).expect(200);
    assertNoLearnerPrivateData(res.body, route);
  });
});

describe('GET /admin/academy/insights/lessons', () => {
  it('counts starters, completers, median time and quiz outcomes per lesson, with no learner identity', async () => {
    const res = await as(admin, '/lessons?course=demo-course').expect(200);
    const a = res.body.lessons.find((l: { lesson_slug: string }) => l.lesson_slug === 'lesson-a');
    expect(a).toMatchObject({ learners_started: 2, learners_completed: 1, completion_rate: 0.5, attempts: 2, learners_attempted: 2, pass_rate: 0.5 });
    expect(typeof a.median_minutes_to_complete).toBe('number');
    const b = res.body.lessons.find((l: { lesson_slug: string }) => l.lesson_slug === 'lesson-b');
    expect(b).toMatchObject({ learners_started: 0, completion_rate: null, median_minutes_to_complete: null, attempts: 0, pass_rate: null });
    expect(res.body.course).toMatchObject({ slug: 'demo-course' });
    expect(res.body.window.from <= res.body.window.to).toBe(true);
    const text = JSON.stringify(res.body);
    for (const secret of [ada.userId, bea.userId, 'ins-ada', 'ins-bea', 'Ada', 'Bea']) expect(text).not.toContain(secret);
  });

  it('respects the window: a window in the past is all zeros with null rates', async () => {
    const res = await as(admin, '/lessons?course=demo-course&from=2020-01-01&to=2020-01-31').expect(200);
    expect(res.body.window).toEqual({ from: '2020-01-01', to: '2020-01-31' });
    expect(res.body.lessons.every((l: { learners_started: number; completion_rate: number | null }) => l.learners_started === 0 && l.completion_rate === null)).toBe(true);
  });

  it('an explicit window around today includes today (Nairobi days, inclusive)', async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date());
    const res = await as(admin, `/lessons?course=demo-course&from=${today}&to=${today}`).expect(200);
    expect(res.body.lessons.find((l: { lesson_slug: string }) => l.lesson_slug === 'lesson-a').learners_started).toBe(2);
  });

  it('400 on a bad window or a missing course, 404 on an unknown course', async () => {
    await as(admin, '/lessons?course=demo-course&from=2026-11-08&to=2026-11-07').expect(400);
    await as(admin, '/lessons?course=demo-course&from=nope').expect(400);
    await as(admin, '/lessons?course=demo-course&from=2020-01-01&to=2026-11-07').expect(400); // over 366 days
    await as(admin, '/lessons').expect(400);
    await as(admin, '/lessons?course=nope').expect(404);
  });
});

describe('GET /admin/academy/insights/questions', () => {
  it('ranks the most-missed questions with a plain-text excerpt and no answers', async () => {
    const res = await as(instructor, '/questions?course=demo-course').expect(200);
    const first = res.body.items[0];
    expect(first).toMatchObject({ lesson_slug: 'lesson-a', question_position: 1, answered: 2, wrong_rate: 0.5 });
    expect(first.prompt_excerpt).toBe('Which of these is a prime number?');
    expect(first.prompt_excerpt.length).toBeLessThanOrEqual(140);
    expect(JSON.stringify(res.body)).not.toMatch(/option|correct|answers|explanation/i);
  });

  it('only questions someone missed are listed; limit is 1..25', async () => {
    const res = await as(admin, '/questions?course=demo-course&limit=1').expect(200);
    expect(res.body.items).toHaveLength(1);
    await as(admin, '/questions?course=demo-course&limit=0').expect(400);
    await as(admin, '/questions?course=demo-course&limit=26').expect(400);
    await as(admin, '/questions?course=nope').expect(404);
  });
});

describe('GET /admin/learners/:id (extended)', () => {
  it('adds lesson-by-lesson progress and attempts (newest first) and keeps the existing fields; never answers', async () => {
    const res = await get(t.app, `/api/v1/admin/learners/${ada.userId}`).set('Cookie', instructor.cookie).expect(200);
    expect(res.body).toMatchObject({ learner: { displayName: 'Ada' }, enrolments: expect.any(Array) as unknown[], capstone: expect.any(Array) as unknown[] });
    expect(res.body.progress).toEqual([expect.objectContaining({ course_slug: 'demo-course', lesson_slug: 'lesson-a', status: expect.any(String) as string, first_viewed_at: expect.any(String) as string })]);
    expect(res.body.attempts).toEqual([{ course_slug: 'demo-course', lesson_slug: 'lesson-a', attempt_number: 1, percent: 100, passed: true, created_at: expect.any(String) as string }]);
    assertNoLearnerPrivateData(res.body, 'learner detail');
    const bad = await get(t.app, `/api/v1/admin/learners/${bea.userId}`).set('Cookie', admin.cookie).expect(200);
    expect(bad.body.attempts[0]).toMatchObject({ percent: 0, passed: false, attempt_number: 1 });
    expect(JSON.stringify(bad.body)).not.toMatch(/answers|results|selected/i);
  });
});
