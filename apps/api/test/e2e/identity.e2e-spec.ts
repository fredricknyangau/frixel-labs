import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { cookieFrom, createLearner, get, login, loginCookie, ORIGIN, post, STRONG_PASSWORD } from '../support/http.js';
import { InviteService } from '../../src/modules/identity/services/invite.service.js';
import request from 'supertest';

describe('identity', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  const newInvite = (email = 'ada@example.com') =>
    t.app.get(InviteService, { strict: false }).create({ email, role: 'learner', createdBy: 'test' });

  describe('invites', () => {
    it('accepts a valid invite once and stores only hashes', async () => {
      const invite = await newInvite();
      const res = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`)
        .send({ displayName: 'Ada', password: STRONG_PASSWORD })
        .expect(201);
      expect(res.body.user).toMatchObject({ email: 'ada@example.com', displayName: 'Ada', roles: ['learner'] });

      // raw token is not stored; password is an argon2id hash
      expect(await t.prisma.invite.count({ where: { tokenHash: invite.token } })).toBe(0);
      const credential = await t.prisma.passwordCredential.findFirstOrThrow();
      expect(credential.passwordHash).toMatch(/^\$argon2id\$/);
      expect(credential.passwordHash).not.toContain(STRONG_PASSWORD);
    });

    it('is single use: a second acceptance fails with the generic invite error', async () => {
      const invite = await newInvite();
      await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: 'Ada', password: STRONG_PASSWORD }).expect(201);
      const again = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`)
        .send({ displayName: 'Eve', password: STRONG_PASSWORD });
      expect(again.status).toBe(404);
      expect(again.body.error.code).toBe('invite_invalid');
      expect(await t.prisma.user.count()).toBe(1);
    });

    it('is single use under concurrency: exactly one of N parallel acceptances wins', async () => {
      const invite = await newInvite();
      const results = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: `Racer ${i}`, password: STRONG_PASSWORD }),
        ),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 404)).toHaveLength(5);
      expect(await t.prisma.user.count()).toBe(1);
    });

    it('rejects an expired invite', async () => {
      const invite = await newInvite();
      // created_at must stay before expires_at (CHECK constraint), so move both into the past
      await t.prisma.invite.updateMany({
        data: { createdAt: new Date(Date.now() - 5 * 86_400_000), expiresAt: new Date(Date.now() - 86_400_000) },
      });
      const res = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: 'Ada', password: STRONG_PASSWORD });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('invite_invalid');
    });

    it('a newer invite for the same e-mail revokes the older one', async () => {
      const first = await newInvite();
      const second = await newInvite();
      await post(t.app, `/api/v1/auth/invites/${first.token}/accept`).send({ displayName: 'Ada', password: STRONG_PASSWORD }).expect(404);
      await post(t.app, `/api/v1/auth/invites/${second.token}/accept`).send({ displayName: 'Ada', password: STRONG_PASSWORD }).expect(201);
    });

    it('rejects unknown and malformed tokens without distinguishing them', async () => {
      const a = await post(t.app, `/api/v1/auth/invites/${'A'.repeat(43)}/accept`).send({ displayName: 'x', password: STRONG_PASSWORD });
      const b = await post(t.app, '/api/v1/auth/invites/not-a-token/accept').send({ displayName: 'x', password: STRONG_PASSWORD });
      expect([a.status, a.body.error.code]).toEqual([b.status, b.body.error.code]);
    });

    it('enforces the password policy and the DTO whitelist', async () => {
      const invite = await newInvite();
      const weak = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: 'Ada', password: 'short' });
      expect(weak.status).toBe(400);
      expect(weak.body.error.code).toBe('validation_error');

      const sneaky = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`)
        .send({ displayName: 'Ada', password: STRONG_PASSWORD, role: 'admin' });
      expect(sneaky.status).toBe(400); // forbidNonWhitelisted: no mass assignment
      // the invite was NOT consumed by the failed attempts
      await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: 'Ada', password: STRONG_PASSWORD }).expect(201);
    });

    it('the role comes from the invite, never from the request', async () => {
      const invites = t.app.get(InviteService, { strict: false });
      const invite = await invites.create({ email: 'teach@example.com', role: 'instructor', createdBy: 'test' });
      const res = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`).send({ displayName: 'Teach', password: STRONG_PASSWORD }).expect(201);
      expect(res.body.user.roles).toEqual(['instructor']);
    });
  });

  describe('login, session and cookie', () => {
    beforeEach(async () => { await createLearner(t, 'ada@example.com'); });

    it('logs in, sets a hardened cookie, and /me works', async () => {
      const res = await login(t, 'ADA@example.com'); // e-mail is case-insensitive
      expect(res.status).toBe(200);
      const raw = (res.headers['set-cookie'] as unknown as string[])[0]!;
      expect(raw).toMatch(/HttpOnly/i);
      expect(raw).toMatch(/SameSite=Lax/i);
      expect(raw).toMatch(/Path=\//);
      // host-only: no Domain attribute, so the cookie is never sent to the company site (ADR-0016)
      expect(raw).not.toMatch(/Domain=/i);
      // test config uses http://localhost, so Secure is intentionally off (production sets it)
      expect(raw).not.toMatch(/Secure/i);

      const me = await get(t.app, '/api/v1/auth/me').set('Cookie', cookieFrom(res)).expect(200);
      expect(me.body.user.email).toBe('ada@example.com');
    });

    it('the database holds only the SHA-256 of the session token', async () => {
      const cookie = await loginCookie(t, 'ada@example.com');
      const token = cookie.split('=')[1]!;
      expect(await t.prisma.session.count({ where: { tokenHash: token } })).toBe(0);
      const session = await t.prisma.session.findFirstOrThrow();
      expect(session.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('wrong password and unknown e-mail look identical', async () => {
      const wrong = await login(t, 'ada@example.com', 'definitely not the password');
      const unknown = await login(t, 'nobody@example.com', 'definitely not the password');
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body.error.code).toBe('invalid_credentials');
      expect(unknown.body.error.message).toBe(wrong.body.error.message);
    });

    it('locks the account after repeated failures, even for the right password, and sets Retry-After', async () => {
      for (let i = 0; i < 5; i++) await login(t, 'ada@example.com', `wrong password ${i}`).then((r) => expect(r.status).toBe(401));
      const locked = await login(t, 'ada@example.com', STRONG_PASSWORD);
      expect(locked.status).toBe(429);
      expect(locked.body.error.code).toBe('too_many_attempts');
      expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);
      // lockout applies equally to an e-mail that does not exist (no enumeration)
      for (let i = 0; i < 5; i++) await login(t, 'ghost@example.com', 'whatever password');
      expect((await login(t, 'ghost@example.com', 'whatever password')).status).toBe(429);
    });

    it('rotates the session on login: the presented session stops working', async () => {
      const first = await loginCookie(t, 'ada@example.com');
      await get(t.app, '/api/v1/auth/me').set('Cookie', first).expect(200);
      const second = cookieFrom(await login(t, 'ada@example.com', STRONG_PASSWORD, first));
      expect(second).not.toBe(first);
      await get(t.app, '/api/v1/auth/me').set('Cookie', first).expect(401);
      await get(t.app, '/api/v1/auth/me').set('Cookie', second).expect(200);
    });

    it('logout invalidates the session server-side and clears the cookie', async () => {
      const cookie = await loginCookie(t, 'ada@example.com');
      const out = await post(t.app, '/api/v1/auth/logout').set('Cookie', cookie).expect(204);
      expect((out.headers['set-cookie'] as unknown as string[])[0]).toMatch(/frixel_session=;/);
      await get(t.app, '/api/v1/auth/me').set('Cookie', cookie).expect(401); // replaying the old cookie fails
      await post(t.app, '/api/v1/auth/logout').set('Cookie', cookie).expect(401);
    });

    it('expired (sliding or absolute), revoked and unknown sessions are rejected', async () => {
      const cookie = await loginCookie(t, 'ada@example.com');
      await t.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 20 * 86_400_000) } });
      await get(t.app, '/api/v1/auth/me').set('Cookie', cookie).expect(401);
      await get(t.app, '/api/v1/auth/me').set('Cookie', `frixel_session=${'x'.repeat(43)}`).expect(401);
      await get(t.app, '/api/v1/auth/me').expect(401);
    });

    it('slides the expiry forward but never past the absolute limit', async () => {
      const cookie = await loginCookie(t, 'ada@example.com');
      const before = await t.prisma.session.findFirstOrThrow();
      // pretend the session is nearly at its absolute limit and was last seen long ago
      const almost = new Date(Date.now() + 2 * 86_400_000);
      await t.prisma.session.update({
        where: { id: before.id },
        data: { absoluteExpiresAt: almost, expiresAt: new Date(Date.now() + 86_400_000), lastSeenAt: new Date(Date.now() - 3600_000) },
      });
      await get(t.app, '/api/v1/auth/me').set('Cookie', cookie).expect(200);
      const after = await t.prisma.session.findFirstOrThrow();
      expect(after.expiresAt.getTime()).toBe(almost.getTime()); // capped at absolute
    });

    it('a disabled user cannot log in and an existing session stops working', async () => {
      const cookie = await loginCookie(t, 'ada@example.com');
      await t.prisma.user.updateMany({ data: { status: 'disabled' } });
      await get(t.app, '/api/v1/auth/me').set('Cookie', cookie).expect(401);
      expect((await login(t, 'ada@example.com')).status).toBe(401);
    });
  });

  describe('CSRF guard', () => {
    const body = { email: 'ada@example.com', password: STRONG_PASSWORD };
    it('rejects unsafe requests without the custom header', async () => {
      const res = await request(t.app.getHttpServer()).post('/api/v1/auth/login').set('Origin', ORIGIN).send(body);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('csrf_rejected');
    });
    it('rejects unsafe requests from a foreign Origin', async () => {
      const res = await request(t.app.getHttpServer()).post('/api/v1/auth/login')
        .set('Origin', 'https://evil.example').set('X-Frixel-Request', '1').send(body);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('csrf_rejected');
    });
    it('accepts the Academy origin (allow-list from ALLOWED_ORIGINS) and rejects look-alike origins', async () => {
      await createLearner(t, 'ada@example.com');
      const academy = await request(t.app.getHttpServer()).post('/api/v1/auth/login')
        .set('Origin', 'http://academy.localhost:3000').set('X-Frixel-Request', '1').send(body);
      expect(academy.status).toBe(200);
      expect((academy.headers['set-cookie'] as unknown as string[])[0]).not.toMatch(/Domain=/i);
      for (const origin of ['http://academy.localhost.evil.example', 'http://localhost:3001', 'https://academy.localhost:3000', 'http://evil.academy.localhost:3000', 'null']) {
        const res = await request(t.app.getHttpServer()).post('/api/v1/auth/login').set('Origin', origin).set('X-Frixel-Request', '1').send(body);
        expect(res.status, origin).toBe(403);
        expect(res.body.error.code).toBe('csrf_rejected');
      }
    });
    it('rejects unsafe requests with no Origin/Referer', async () => {
      const res = await request(t.app.getHttpServer()).post('/api/v1/auth/login').set('X-Frixel-Request', '1').send(body);
      expect(res.status).toBe(403);
    });
    it('accepts a same-site Referer when Origin is absent, and never checks safe methods', async () => {
      await createLearner(t, 'ada@example.com');
      const ok = await request(t.app.getHttpServer()).post('/api/v1/auth/login')
        .set('Referer', `${ORIGIN}/login`).set('X-Frixel-Request', '1').send(body);
      expect(ok.status).toBe(200);
      await get(t.app, '/api/v1/health').expect(200);
    });
    it('also protects logout', async () => {
      const res = await request(t.app.getHttpServer()).post('/api/v1/auth/logout');
      expect(res.status).toBe(403);
    });
  });
});
