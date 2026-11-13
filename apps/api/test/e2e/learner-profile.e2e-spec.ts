import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { getAs, learnerWithAccess, markStepsDone, postAs, publishFixture } from '../support/learn.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff } from '../support/staff.js';

/** Slice E1 (ADR-0024): profile, study windows, lengths, finish-early, feedback status, owner account routes. */
const A = '/api/v1/academy';
const AUTH = '/api/v1/auth';
const UNKNOWN = '0197a0aa-0000-7000-8000-000000000001';
const NEW_PASSWORD = 'a much longer passphrase 2026';

let t: TestApp;
const send = (method: 'put' | 'patch' | 'delete', cookie: string, path: string) =>
  request(t.app.getHttpServer())[method](path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);

beforeAll(async () => { t = await createTestApp(); });
afterAll(async () => { await t.app.close(); });
beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

const fieldsOf = (res: { body: { error?: { details?: { field: string; problems: string[] }[] } } }) => (res.body.error?.details ?? []).map((d) => d.field);

describe('authentication on every new route', () => {
  it('answers 401 without a session', async () => {
    const calls: [string, () => request.Test][] = [
      ['GET profile', () => get(t.app, `${A}/me/profile`)],
      ['PATCH profile', () => request(t.app.getHttpServer()).patch(`${A}/me/profile`).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').send({})],
      ['PUT windows', () => request(t.app.getHttpServer()).put(`${A}/me/study-windows`).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').send({ windows: [] })],
      ['PATCH preferences', () => request(t.app.getHttpServer()).patch(`${A}/me/preferences`).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').send({})],
      ['GET feedback', () => get(t.app, `${A}/me/feedback`)],
      ['POST finish', () => post(t.app, `${A}/me/blocks/${UNKNOWN}/finish`)],
      ['PATCH auth/me', () => request(t.app.getHttpServer()).patch(`${AUTH}/me`).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').send({ displayName: 'X' })],
      ['POST password', () => post(t.app, `${AUTH}/password`).send({ currentPassword: 'x', newPassword: 'y' })],
      ['GET sessions', () => get(t.app, `${AUTH}/sessions`)],
      ['POST revoke-others', () => post(t.app, `${AUTH}/sessions/revoke-others`)],
      ['DELETE session', () => request(t.app.getHttpServer()).delete(`${AUTH}/sessions/${UNKNOWN}`).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1')],
    ];
    for (const [name, call] of calls) expect((await call()).status, name).toBe(401);
  });
});

describe('profile', () => {
  it('returns defaults without writing, then saves, trims, clears and isolates per learner', async () => {
    const a = await learnerWithAccess(t, 'pa@example.com', true, { displayName: 'Ada Lovelace' });
    const b = await learnerWithAccess(t, 'pb@example.com', false, { displayName: 'Bea B' });
    const d = (await getAs(t, a.cookie, `${A}/me/profile`).expect(200)).body;
    expect(d).toMatchObject({ displayName: 'Ada Lovelace', email: 'pa@example.com', bio: '', learningGoal: '', situation: null, location: '', links: { github: null, linkedin: null, website: null }, timeZone: 'Africa/Nairobi', windows: [], summary: { courses: 1, lessonsCompleted: 0, focusMinutesThisWeek: 0, sessionsThisWeek: 0, weeklyTarget: 3 } });
    expect(await t.prisma.learnerProfile.count()).toBe(0); // GET never writes

    const saved = (await send('patch', a.cookie, `${A}/me/profile`).send({ bio: '  I build small APIs.  ', learningGoal: 'Get a backend job', situation: 'student', location: 'Nakuru, Kenya', links: { github: 'https://github.com/ada', website: '' }, timeZone: 'Europe/London' }).expect(200)).body;
    expect(saved).toMatchObject({ bio: 'I build small APIs.', learningGoal: 'Get a backend job', situation: 'student', location: 'Nakuru, Kenya', timeZone: 'Europe/London', links: { github: 'https://github.com/ada', linkedin: null, website: null } });
    // partial patch leaves the rest alone; '' and null clear
    const cleared = (await send('patch', a.cookie, `${A}/me/profile`).send({ bio: '', situation: null, links: { github: null } }).expect(200)).body;
    expect(cleared).toMatchObject({ bio: '', situation: null, learningGoal: 'Get a backend job', links: { github: null } });
    expect(await t.prisma.learnerProfile.count()).toBe(1);
    // the other learner never sees it
    expect((await getAs(t, b.cookie, `${A}/me/profile`).expect(200)).body).toMatchObject({ displayName: 'Bea B', location: '', timeZone: 'Africa/Nairobi' });
  });

  it('rejects bad input with a field map', async () => {
    const a = await learnerWithAccess(t, 'pv@example.com');
    const cases: [object, string][] = [
      [{ bio: 'x'.repeat(281) }, 'bio'],
      [{ learningGoal: 'x'.repeat(281) }, 'learningGoal'],
      [{ location: 'x'.repeat(81) }, 'location'],
      [{ situation: 'astronaut' }, 'situation'],
      [{ links: { github: 'http://github.com/a' } }, 'links.github'],
      [{ links: { website: `https://${'a'.repeat(200)}.com` } }, 'links.website'],
      [{ timeZone: 'Mars/Olympus' }, 'timeZone'],
    ];
    for (const [body, field] of cases) {
      const res = await send('patch', a.cookie, `${A}/me/profile`).send(body).expect(400);
      expect(res.body.error.code).toBe('validation_error');
      expect(fieldsOf(res), JSON.stringify(body)).toContain(field);
    }
    await send('patch', a.cookie, `${A}/me/profile`).send({ isAdmin: true }).expect(400); // unknown field
    expect(await t.prisma.learnerProfile.count()).toBe(0);
  });

  it('the database refuses what the API refuses', async () => {
    const a = await learnerWithAccess(t, 'pd@example.com');
    for (const bad of [{ bio: 'x'.repeat(281) }, { situation: 'astronaut' }, { githubUrl: 'http://x.co' }, { location: 'x'.repeat(81) }, { timeZone: 'x'.repeat(65) }]) {
      await expect(t.prisma.learnerProfile.create({ data: { userId: a.userId, ...bad } })).rejects.toThrow();
    }
  });

  it('summarises only the caller\'s own rows, in the learner\'s week', async () => {
    const a = await learnerWithAccess(t, 'ps@example.com');
    const s = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    await markStepsDone(t, s.id);
    await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/complete`).expect(200);
    const other = await learnerWithAccess(t, 'ps2@example.com');
    const o = (await postAs(t, other.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    await markStepsDone(t, o.id);
    await postAs(t, other.cookie, `${A}/me/sessions/${o.id}/complete`).expect(200);
    await send('put', a.cookie, `${A}/me/preferences`).send({ weeklySessionTarget: null }).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/profile`).expect(200)).body.summary).toMatchObject({ courses: 1, sessionsThisWeek: 1, weeklyTarget: null });
  });
});

describe('PUT /academy/me/study-windows', () => {
  const w = (weekday: number, start: string, end: string) => ({ weekday, start, end });
  it('replaces all windows, returns them sorted, and shows them on the profile', async () => {
    const a = await learnerWithAccess(t, 'wa@example.com');
    const b = await learnerWithAccess(t, 'wb@example.com');
    const res = (await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [w(2, '19:00', '21:00'), w(0, '19:00', '21:00'), w(0, '06:00', '07:00'), w(6, '22:00', '24:00')] }).expect(200)).body;
    expect(res.windows.map((x: { weekday: number; start: string; end: string }) => `${x.weekday} ${x.start}-${x.end}`)).toEqual(['0 06:00-07:00', '0 19:00-21:00', '2 19:00-21:00', '6 22:00-24:00']);
    expect(res.windows[0].id).toMatch(/^[0-9a-f-]{36}$/);
    await send('put', b.cookie, `${A}/me/study-windows`).send({ windows: [w(4, '10:00', '11:00')] }).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/profile`).expect(200)).body.windows).toHaveLength(4);
    // replace-all: the second save is the whole truth, and an empty list clears
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [w(1, '08:00', '09:00')] }).expect(200);
    expect(await t.prisma.studyWindow.count({ where: { userId: a.userId } })).toBe(1);
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [] }).expect(200);
    expect(await t.prisma.studyWindow.count({ where: { userId: a.userId } })).toBe(0);
    expect(await t.prisma.studyWindow.count({ where: { userId: b.userId } })).toBe(1); // untouched
  });

  it('is idempotent for the same body', async () => {
    const a = await learnerWithAccess(t, 'wi@example.com');
    const body = { windows: [w(0, '19:00', '21:00')] };
    const first = (await send('put', a.cookie, `${A}/me/study-windows`).send(body).expect(200)).body;
    const second = (await send('put', a.cookie, `${A}/me/study-windows`).send(body).expect(200)).body;
    expect(second.windows.map((x: { start: string }) => x.start)).toEqual(first.windows.map((x: { start: string }) => x.start));
    expect(await t.prisma.studyWindow.count({ where: { userId: a.userId } })).toBe(1);
  });

  it('refuses overlap, short, crossing midnight, 22 windows and bad text, saving nothing', async () => {
    const a = await learnerWithAccess(t, 'wv@example.com');
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [w(3, '10:00', '11:00')] }).expect(200);
    const many = Array.from({ length: 22 }, (_, i) => w(i % 7, `${String(Math.floor(i / 7) * 6).padStart(2, '0')}:00`, `${String(Math.floor(i / 7) * 6 + 1).padStart(2, '0')}:00`));
    const bad: [unknown[], string][] = [
      [[w(0, '19:00', '21:00'), w(0, '20:00', '22:00')], 'windows.1.start'],
      [[w(0, '19:00', '19:14')], 'windows.0.end'],
      [[w(0, '23:00', '01:00')], 'windows.0.end'],
      [[w(0, '19:00', '25:00')], 'windows.0.end'],
      [[w(0, '7pm', '8pm')], 'windows.0.start'],
      [many, 'windows'],
    ];
    for (const [windows, field] of bad) {
      const res = await send('put', a.cookie, `${A}/me/study-windows`).send({ windows }).expect(400);
      expect(fieldsOf(res)).toContain(field);
    }
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [w(7, '19:00', '20:00')] }).expect(400); // weekday out of range (DTO)
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [w(0, '23:00', '24:00')] }).expect(200); // 24:00 is allowed as an end
    // the earlier good save was replaced only by that last valid one
    expect(await t.prisma.studyWindow.count({ where: { userId: a.userId } })).toBe(1);
  });

  it('the database refuses a window under 15 minutes or out of range', async () => {
    const a = await learnerWithAccess(t, 'wd@example.com');
    for (const bad of [{ weekday: 7, startMinute: 0, endMinute: 60 }, { weekday: 0, startMinute: 1440, endMinute: 1440 }, { weekday: 0, startMinute: 600, endMinute: 614 }, { weekday: 0, startMinute: 600, endMinute: 1441 }]) {
      await expect(t.prisma.studyWindow.create({ data: { userId: a.userId, ...bad } })).rejects.toThrow();
    }
    await expect(t.prisma.studyWindow.create({ data: { userId: a.userId, weekday: 0, startMinute: 600, endMinute: 615 } })).resolves.toBeTruthy();
  });

  it('shows the dashboard line source: nextWindow and timeZone on /me/week, and a null target', async () => {
    const a = await learnerWithAccess(t, 'wn@example.com');
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body).toMatchObject({ nextWindow: null, timeZone: 'Africa/Nairobi', sessionTarget: 3 });
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [0, 1, 2, 3, 4, 5, 6].map((d) => w(d, '00:00', '24:00')) }).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.nextWindow).toMatchObject({ start: '00:00', end: '24:00', now: true });
    await send('put', a.cookie, `${A}/me/preferences`).send({ weeklySessionTarget: null }).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.sessionTarget).toBeNull();
  });
});

describe('study lengths', () => {
  it('accepts the old value 25 and a new value 37, refuses 121 in the API AND the database', async () => {
    const a = await learnerWithAccess(t, 'la@example.com');
    await send('put', a.cookie, `${A}/me/preferences`).send({ focusMinutes: 25 }).expect(200);
    expect((await send('patch', a.cookie, `${A}/me/preferences`).send({ focusMinutes: 37, breakMinutes: 7, weeklySessionTarget: 20 }).expect(200)).body).toMatchObject({ focusMinutes: 37, breakMinutes: 7, weeklySessionTarget: 20 });
    for (const bad of [{ focusMinutes: 121 }, { focusMinutes: 4 }, { breakMinutes: 31 }, { breakMinutes: 0 }, { weeklySessionTarget: 29 }, { weeklySessionTarget: 0 }, { focusMinutes: 12.5 }]) {
      await send('patch', a.cookie, `${A}/me/preferences`).send(bad).expect(400);
    }
    await expect(t.prisma.$executeRaw`UPDATE academy.learner_preferences SET focus_minutes = 121 WHERE user_id = ${a.userId}::uuid`).rejects.toThrow(/check/i);
    await expect(t.prisma.$executeRaw`UPDATE academy.learner_preferences SET break_minutes = 31 WHERE user_id = ${a.userId}::uuid`).rejects.toThrow(/check/i);
    await expect(t.prisma.$executeRaw`UPDATE academy.learner_preferences SET weekly_session_target = 29 WHERE user_id = ${a.userId}::uuid`).rejects.toThrow(/check/i);
    await expect(t.prisma.$executeRaw`UPDATE academy.learner_preferences SET focus_minutes = 120, break_minutes = 1, weekly_session_target = NULL WHERE user_id = ${a.userId}::uuid`).resolves.toBe(1);
  });

  it('onboarding takes a custom length and "No target"', async () => {
    const a = await learnerWithAccess(t, 'lo@example.com');
    const res = (await postAs(t, a.cookie, `${A}/me/onboarding`).send({ plainReading: false, focusMinutes: 37, weeklySessionTarget: null, experienceLevel: 'some_experience' }).expect(200)).body;
    expect(res).toMatchObject({ focusMinutes: 37, weeklySessionTarget: null, onboardingCompleted: true });
    await postAs(t, a.cookie, `${A}/me/onboarding`).send({ plainReading: false, focusMinutes: 121, experienceLevel: 'some_experience' }).expect(400);
  });

  it('planned session minutes are 5-240 and blocks use the kind\'s range', async () => {
    const a = await learnerWithAccess(t, 'lp@example.com');
    for (const ok of [5, 37, 240]) await postAs(t, a.cookie, `${A}/me/sessions`).send({ plannedMinutes: ok }).expect(201);
    for (const bad of [4, 241]) await postAs(t, a.cookie, `${A}/me/sessions`).send({ plannedMinutes: bad }).expect(400);
    const s = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    const blocks = `${A}/me/sessions/${s.id}/blocks`;
    const tooLong = await postAs(t, a.cookie, blocks).send({ kind: 'focus', minutes: 121 }).expect(400);
    expect(tooLong.body.error.details).toEqual([{ field: 'minutes', problems: ['must be between 5 and 120'] }]);
    await postAs(t, a.cookie, blocks).send({ kind: 'break', minutes: 31 }).expect(400);
    const live = (await postAs(t, a.cookie, blocks).send({ kind: 'focus', minutes: 37 }).expect(200)).body;
    expect(Date.parse(live.plannedEndAt) - Date.parse(live.startedAt)).toBe(37 * 60_000);
  });
});

describe('POST /academy/me/blocks/:id/finish', () => {
  async function liveBlock(cookie: string, minutes = 37, kind: 'focus' | 'break' = 'focus') {
    const s = (await postAs(t, cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    const b = (await postAs(t, cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind, minutes }).expect(200)).body;
    return { sessionId: s.id as string, id: b.id as string };
  }
  /** Moves a running block's start into the past so real minutes have "elapsed". */
  const age = (id: string, minutesAgo: number, extra: { pausedMinutesAgo?: number } = {}) =>
    t.prisma.focusBlock.update({
      where: { id },
      data: { startedAt: new Date(Date.now() - minutesAgo * 60_000), plannedEndAt: new Date(Date.now() + 15 * 60_000), pausedAt: extra.pausedMinutesAgo ? new Date(Date.now() - extra.pausedMinutesAgo * 60_000) : null },
    });

  it('cancels a block under a minute and says so', async () => {
    const a = await learnerWithAccess(t, 'fa@example.com');
    const { id } = await liveBlock(a.cookie);
    const res = (await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200)).body;
    expect(res).toMatchObject({ state: 'cancelled', outcome: 'cancelled' });
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id } })).cancelledAt).not.toBeNull();
  });

  it('completes a running block with the real minutes', async () => {
    const a = await learnerWithAccess(t, 'fr@example.com');
    const { id, sessionId } = await liveBlock(a.cookie, 25);
    await age(id, 10);
    const res = (await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200)).body;
    expect(res).toMatchObject({ state: 'completed', outcome: 'completed' });
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${sessionId}`).expect(200)).body.recap).toMatchObject({ focusBlocksCompleted: 1, focusMinutes: 10 });
  });

  it('ends a paused block at pausedAt: the time paused afterwards does not count', async () => {
    const a = await learnerWithAccess(t, 'fp@example.com');
    const { id, sessionId } = await liveBlock(a.cookie, 37);
    await age(id, 20, { pausedMinutesAgo: 15 });
    const res = (await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200)).body;
    expect(res).toMatchObject({ state: 'completed', outcome: 'completed' });
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${sessionId}`).expect(200)).body.recap.focusMinutes).toBe(5);
  });

  it('is idempotent, and frees the learner to start another block', async () => {
    const a = await learnerWithAccess(t, 'fi@example.com');
    const { id, sessionId } = await liveBlock(a.cookie, 25);
    await age(id, 12);
    await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200);
    const completedAt = (await t.prisma.focusBlock.findUniqueOrThrow({ where: { id } })).completedAt!.toISOString();
    const again = (await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200)).body;
    expect(again).toMatchObject({ state: 'completed', outcome: 'completed' });
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id } })).completedAt!.toISOString()).toBe(completedAt); // the second call changed nothing
    await postAs(t, a.cookie, `${A}/me/sessions/${sessionId}/blocks`).send({ kind: 'break', minutes: 1 }).expect(200);
  });

  it('works for breaks too, and another user\'s block is 404', async () => {
    const a = await learnerWithAccess(t, 'fb@example.com');
    const other = await learnerWithAccess(t, 'fb2@example.com');
    const { id } = await liveBlock(a.cookie, 5, 'break');
    await postAs(t, other.cookie, `${A}/me/blocks/${id}/finish`).expect(404);
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id } })).cancelledAt).toBeNull(); // untouched
    expect((await postAs(t, a.cookie, `${A}/me/blocks/${id}/finish`).expect(200)).body.outcome).toBe('cancelled');
    await postAs(t, a.cookie, `${A}/me/blocks/${UNKNOWN}/finish`).expect(404);
    await postAs(t, a.cookie, `${A}/me/blocks/not-a-uuid/finish`).expect(400);
  });
});

describe('GET /academy/me/feedback', () => {
  it('shows the learner their own notes with a status, newest first, and never the staff note', async () => {
    const a = await learnerWithAccess(t, 'ga@example.com');
    const b = await learnerWithAccess(t, 'gb@example.com');
    await postAs(t, a.cookie, `${A}/me/feedback`).send({ text: 'First note', page: '/learn' }).expect(201);
    await postAs(t, a.cookie, `${A}/me/feedback`).send({ text: 'Second note' }).expect(201);
    await postAs(t, b.cookie, `${A}/me/feedback`).send({ text: 'Not yours' }).expect(201);
    const [first, second] = await t.prisma.pilotFeedback.findMany({ where: { userId: a.userId }, orderBy: { createdAt: 'asc' } });
    const triagedAt = new Date();
    await t.prisma.pilotFeedback.update({ where: { id: first!.id }, data: { status: 'planned', staffNote: 'STAFF-ONLY-NOTE', triagedBy: b.userId, triagedAt } });
    await t.prisma.pilotFeedback.update({ where: { id: second!.id }, data: { status: 'wont_do', staffNote: 'STAFF-ONLY-NOTE-2' } });
    const res = (await getAs(t, a.cookie, `${A}/me/feedback`).expect(200)).body;
    expect(res.items.map((i: { text: string; status: string }) => [i.text, i.status])).toEqual([['Second note', 'not_planned'], ['First note', 'planned']]);
    expect(Object.keys(res.items[0]).sort()).toEqual(['createdAt', 'id', 'page', 'status', 'text', 'updatedAt']);
    expect(res.items[1].updatedAt).toBe(triagedAt.toISOString()); // triaged_at ?? created_at
    expect(res.items[0].updatedAt).toBe(res.items[0].createdAt);
    expect(res.nextCursor).toBeNull();
    const text = JSON.stringify(res);
    for (const leak of ['STAFF-ONLY', 'staff_note', 'staffNote', 'triaged', 'Not yours', b.userId]) expect(text, leak).not.toContain(leak);
    expect((await getAs(t, b.cookie, `${A}/me/feedback`).expect(200)).body.items).toHaveLength(1);
  });

  it('maps new to received and done to done, paginates 20 at a time, and refuses a bad cursor', async () => {
    const a = await learnerWithAccess(t, 'gp@example.com');
    const base = Date.now() - 60 * 60_000;
    await t.prisma.pilotFeedback.createMany({ data: Array.from({ length: 25 }, (_, i) => ({ userId: a.userId, text: `note ${i}`, createdAt: new Date(base + i * 1000), status: i === 0 ? 'done' : 'new' })) });
    const page1 = (await getAs(t, a.cookie, `${A}/me/feedback`).expect(200)).body;
    expect(page1.items).toHaveLength(20);
    expect(page1.items[0].text).toBe('note 24');
    expect(page1.items[0].status).toBe('received');
    expect(page1.nextCursor).toEqual(expect.any(String));
    const page2 = (await getAs(t, a.cookie, `${A}/me/feedback?cursor=${page1.nextCursor}`).expect(200)).body;
    expect(page2.items.map((i: { text: string }) => i.text)).toEqual(['note 4', 'note 3', 'note 2', 'note 1', 'note 0']);
    expect(page2.items[4].status).toBe('done');
    expect(page2.nextCursor).toBeNull();
    await getAs(t, a.cookie, `${A}/me/feedback?cursor=garbage`).expect(400);
  });
});

describe('private data (ADR-0017, ADR-0024)', () => {
  it('the owner\'s export has the profile and windows; the staff person detail has none of the new keys', async () => {
    const admin = await createStaff(t, 'pr-admin@example.com', 'admin');
    const a = await learnerWithAccess(t, 'pr@example.com');
    await send('patch', a.cookie, `${A}/me/profile`).send({ bio: 'PRIVATE-BIO-TEXT', location: 'Nakuru', links: { github: 'https://github.com/pr' } }).expect(200);
    await send('put', a.cookie, `${A}/me/study-windows`).send({ windows: [{ weekday: 2, start: '19:00', end: '21:00' }] }).expect(200);
    const mine = (await getAs(t, a.cookie, `${A}/me/export`).expect(200)).body as { private: Record<string, Record<string, unknown>[]> };
    expect(mine.private.learner_profile).toHaveLength(1);
    expect(mine.private.learner_profile![0]).toMatchObject({ bio: 'PRIVATE-BIO-TEXT', location: 'Nakuru', github_url: 'https://github.com/pr', time_zone: 'Africa/Nairobi' });
    expect(mine.private.study_windows![0]).toMatchObject({ weekday: 2, start_minute: 1140, end_minute: 1260 });
    const detail = await get(t.app, `/api/v1/admin/people/${a.userId}`).set('Cookie', admin.cookie).expect(200);
    assertNoLearnerPrivateData(detail.body, 'people detail');
    expect(JSON.stringify(detail.body)).not.toContain('PRIVATE-BIO-TEXT');
    const exp = await post(t.app, `/api/v1/admin/people/${a.userId}/export`).set('Cookie', admin.cookie).send().expect(200);
    expect(JSON.stringify(exp.body)).not.toMatch(/PRIVATE-BIO-TEXT|learner_profile|study_windows|start_minute/);
  });

  it('the tripwire catches the new keys', () => {
    for (const key of ['bio', 'learning_goal', 'situation', 'location', 'github_url', 'linkedin_url', 'website_url', 'time_zone', 'study_windows', 'weekday', 'start_minute']) {
      expect(() => assertNoLearnerPrivateData({ [key]: 1 }), key).toThrow();
    }
    expect(() => assertNoLearnerPrivateData({ relocation: 1 })).not.toThrow();
  });
});

describe('PATCH /auth/me', () => {
  it('renames, trims, and refuses empty, long or control characters', async () => {
    const a = await learnerWithAccess(t, 'na@example.com', true, { displayName: 'Old Name' });
    const res = (await send('patch', a.cookie, `${AUTH}/me`).send({ displayName: '  Ada Lovelace  ' }).expect(200)).body;
    expect(res.user).toMatchObject({ id: a.userId, displayName: 'Ada Lovelace', email: 'na@example.com', roles: ['learner'] });
    expect((await getAs(t, a.cookie, `${AUTH}/me`).expect(200)).body.user.displayName).toBe('Ada Lovelace');
    for (const bad of ['', '   ', 'x'.repeat(81), 'bad\u0007name', 'new\nline']) await send('patch', a.cookie, `${AUTH}/me`).send({ displayName: bad }).expect(400);
    await send('patch', a.cookie, `${AUTH}/me`).send({ displayName: 'Ok', role: 'admin' }).expect(400); // no smuggled fields
    expect((await t.prisma.user.findUniqueOrThrow({ where: { id: a.userId } })).displayName).toBe('Ada Lovelace');
  });
});

describe('POST /auth/password', () => {
  it('changes the password, keeps this session, revokes the others, and the old password stops working', async () => {
    const { userId } = await createLearner(t, 'pw@example.com');
    const here = await loginCookie(t, 'pw@example.com');
    const elsewhere = await loginCookie(t, 'pw@example.com');
    await post(t.app, `${AUTH}/password`).set('Cookie', here).send({ currentPassword: STRONG_PASSWORD, newPassword: NEW_PASSWORD }).expect(204);
    await get(t.app, `${AUTH}/me`).set('Cookie', here).expect(200);
    await get(t.app, `${AUTH}/me`).set('Cookie', elsewhere).expect(401);
    await post(t.app, `${AUTH}/login`).send({ email: 'pw@example.com', password: STRONG_PASSWORD }).expect(401);
    await post(t.app, `${AUTH}/login`).send({ email: 'pw@example.com', password: NEW_PASSWORD }).expect(200);
    const [event] = await t.prisma.auditEvent.findMany({ where: { action: 'identity.password.changed', targetId: userId } });
    expect(event).toBeTruthy();
    expect(JSON.stringify(event)).not.toContain(NEW_PASSWORD);
    expect(JSON.stringify(event)).not.toContain(STRONG_PASSWORD);
  });

  it('rejects a wrong current password, a policy-breaking or unchanged new one, saving nothing', async () => {
    await createLearner(t, 'pwvalid@example.com');
    const cookie = await loginCookie(t, 'pwvalid@example.com');
    const wrong = await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: 'not the password', newPassword: NEW_PASSWORD }).expect(400);
    expect(wrong.body.error.details).toEqual([{ field: 'currentPassword', problems: ['is incorrect'] }]);
    const short = await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: 'short' }).expect(400);
    expect(fieldsOf(short)).toEqual(['newPassword']);
    const withEmail = await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: 'pwvalid@example.com 1234' }).expect(400);
    expect(fieldsOf(withEmail)).toEqual(['newPassword']);
    const same = await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: STRONG_PASSWORD }).expect(400);
    expect(same.body.error.details[0].problems).toContain('must be different from the current password');
    await post(t.app, `${AUTH}/login`).send({ email: 'pwvalid@example.com', password: STRONG_PASSWORD }).expect(200); // still the old one
  });

  it('counts wrong current passwords toward the account lockout', async () => {
    await createLearner(t, 'pwl@example.com');
    const cookie = await loginCookie(t, 'pwl@example.com');
    for (let i = 0; i < 5; i++) await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: `wrong ${i}`, newPassword: NEW_PASSWORD }).expect(400);
    const locked = await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: NEW_PASSWORD }).expect(429);
    expect(locked.body.error.code).toBe('too_many_attempts');
  });

  it('refuses an account with MFA and a staff account with 409 mfa_account', async () => {
    const withMfa = await learnerWithAccess(t, 'pwm@example.com');
    await t.prisma.mfaFactor.create({ data: { userId: withMfa.userId, secretCiphertext: 'x', confirmedAt: new Date() } });
    const res = await post(t.app, `${AUTH}/password`).set('Cookie', withMfa.cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: NEW_PASSWORD }).expect(409);
    expect(res.body.error).toMatchObject({ code: 'mfa_account', message: 'Change this password from Frixel Admin' });
    const staff = await createStaff(t, 'pw-staff@example.com', 'instructor');
    await post(t.app, `${AUTH}/password`).set('Cookie', staff.cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: NEW_PASSWORD }).expect(409);
  });

  it('rejects unknown fields and over-long input', async () => {
    await createLearner(t, 'pwx@example.com');
    const cookie = await loginCookie(t, 'pwx@example.com');
    await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: NEW_PASSWORD, userId: UNKNOWN }).expect(400);
    await post(t.app, `${AUTH}/password`).set('Cookie', cookie).send({ currentPassword: STRONG_PASSWORD, newPassword: 'x'.repeat(129) }).expect(400);
  });
});

describe('sessions', () => {
  it('lists own live sessions only, with no device data, marking the current one', async () => {
    await createLearner(t, 'sa@example.com');
    await createLearner(t, 'sb@example.com');
    const one = await loginCookie(t, 'sa@example.com');
    const two = await loginCookie(t, 'sa@example.com');
    await loginCookie(t, 'sb@example.com');
    const list = (await get(t.app, `${AUTH}/sessions`).set('Cookie', one).expect(200)).body as { id: string; current: boolean }[];
    expect(list).toHaveLength(2);
    expect(list.filter((s) => s.current)).toHaveLength(1);
    expect(Object.keys(list[0]!).sort()).toEqual(['createdAt', 'current', 'expiresAt', 'id', 'lastSeenAt']);
    expect((await get(t.app, `${AUTH}/sessions`).set('Cookie', two).expect(200)).body.find((s: { current: boolean }) => s.current).id).not.toBe(list.find((s) => s.current)!.id);
    // expired and revoked sessions are not listed
    await t.prisma.session.updateMany({ where: { id: list.find((s) => !s.current)!.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await get(t.app, `${AUTH}/sessions`).set('Cookie', one).expect(200)).body).toHaveLength(1);
  });

  it('revokes the others and keeps this one; repeating is harmless', async () => {
    await createLearner(t, 'sr@example.com');
    const keep = await loginCookie(t, 'sr@example.com');
    const gone1 = await loginCookie(t, 'sr@example.com');
    const gone2 = await loginCookie(t, 'sr@example.com');
    await post(t.app, `${AUTH}/sessions/revoke-others`).set('Cookie', keep).expect(204);
    await post(t.app, `${AUTH}/sessions/revoke-others`).set('Cookie', keep).expect(204);
    await get(t.app, `${AUTH}/me`).set('Cookie', keep).expect(200);
    await get(t.app, `${AUTH}/me`).set('Cookie', gone1).expect(401);
    await get(t.app, `${AUTH}/me`).set('Cookie', gone2).expect(401);
  });

  it('revokes one other session; the current one is 409; another user\'s or unknown is 404', async () => {
    await createLearner(t, 'sd@example.com');
    await createLearner(t, 'sd2@example.com');
    const me = await loginCookie(t, 'sd@example.com');
    const other = await loginCookie(t, 'sd@example.com');
    const stranger = await loginCookie(t, 'sd2@example.com');
    const mine = (await get(t.app, `${AUTH}/sessions`).set('Cookie', me).expect(200)).body as { id: string; current: boolean }[];
    const current = mine.find((s) => s.current)!;
    const target = mine.find((s) => !s.current)!;
    const strangerId = ((await get(t.app, `${AUTH}/sessions`).set('Cookie', stranger).expect(200)).body as { id: string }[])[0]!.id;
    const del = (cookie: string, id: string) => send('delete', cookie, `${AUTH}/sessions/${id}`);
    const conflict = await del(me, current.id).expect(409);
    expect(conflict.body.error.message).toBe('Use Sign out for this device');
    await del(me, strangerId).expect(404);
    await get(t.app, `${AUTH}/me`).set('Cookie', stranger).expect(200); // the stranger's session survived
    await del(me, UNKNOWN).expect(404);
    await del(me, target.id).expect(204);
    await get(t.app, `${AUTH}/me`).set('Cookie', other).expect(401);
    await del(me, target.id).expect(404); // already gone
    await del(me, 'not-a-uuid').expect(400);
  });
});
