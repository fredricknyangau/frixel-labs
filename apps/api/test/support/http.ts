import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { InviteService } from '../../src/modules/identity/services/invite.service.js';
import type { TestApp } from './app.js';

export const ORIGIN = 'http://localhost:3000';
export const STRONG_PASSWORD = 'correct horse battery staple';

/** A browser-like unsafe request: passes the CSRF guard (Origin + custom header). */
export const post = (app: NestExpressApplication, path: string) =>
  request(app.getHttpServer()).post(path).set('Origin', ORIGIN).set('X-Frixel-Request', '1');

export const get = (app: NestExpressApplication, path: string) => request(app.getHttpServer()).get(path);

export function cookieFrom(res: { headers: Record<string, unknown> }): string {
  const header = res.headers['set-cookie'] as string[] | undefined;
  const cookie = header?.find((c) => c.startsWith('frixel_session='));
  if (!cookie) throw new Error('no session cookie in response');
  return cookie.split(';')[0]!; // "frixel_session=<token>"
}

/** Creates an invite through the (CLI-facing) service, then accepts it over HTTP. */
export async function createLearner(
  t: TestApp,
  email: string,
  options: { role?: 'learner' | 'instructor' | 'admin'; password?: string; displayName?: string } = {},
) {
  const invites = t.app.get(InviteService, { strict: false });
  const invite = await invites.create({ email, role: options.role ?? 'learner', createdBy: 'test' });
  const res = await post(t.app, `/api/v1/auth/invites/${invite.token}/accept`)
    .send({ displayName: options.displayName ?? 'Test Learner', password: options.password ?? STRONG_PASSWORD })
    .expect(201);
  return { userId: res.body.user.id as string, email, password: options.password ?? STRONG_PASSWORD };
}

export async function login(t: TestApp, email: string, password = STRONG_PASSWORD, presentedCookie?: string) {
  const req = post(t.app, '/api/v1/auth/login');
  if (presentedCookie) req.set('Cookie', presentedCookie);
  const res = await req.send({ email, password });
  return res;
}

export async function loginCookie(t: TestApp, email: string, password = STRONG_PASSWORD): Promise<string> {
  const res = await login(t, email, password);
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return cookieFrom(res);
}
