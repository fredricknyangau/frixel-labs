import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../../core/errors/app-error.js';
import { PERMISSIONS_KEY, STAFF_ONLY_KEY, STEP_UP_KEY } from '../decorators/permissions.decorator.js';
import type { AuthenticatedUser } from '../types.js';
import { PermissionsGuard } from './permissions.guard.js';

type Meta = Partial<Record<string, unknown>>;

function run(auth: AuthenticatedUser | undefined, meta: Meta) {
  const reflector = { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ auth }) }),
  } as unknown as ExecutionContext;
  return () => new PermissionsGuard(reflector).canActivate(context);
}

const user = (over: Partial<AuthenticatedUser> = {}): AuthenticatedUser => ({
  userId: 'u', sessionId: 's', roles: ['admin'], isStaff: true, mfaVerified: true, stepUpAt: null, ...over,
});
const status = (fn: () => unknown) => {
  try { fn(); return 200; } catch (e) { return e instanceof AppError ? `${e.status}` : 'other'; }
};
const codeOf = (fn: () => unknown) => { try { fn(); return null; } catch (e) { return (e as AppError).code; } };

describe('PermissionsGuard', () => {
  const needsRequests = { [PERMISSIONS_KEY]: ['academy.requests:decide'] };

  it('no session -> 401', () => expect(status(run(undefined, needsRequests))).toBe('401'));
  it('learner -> 403, even on StaffOnly', () => {
    const learner = user({ roles: ['learner'], isStaff: false, mfaVerified: false });
    expect(status(run(learner, needsRequests))).toBe('403');
    expect(status(run(learner, { [STAFF_ONLY_KEY]: true }))).toBe('403');
  });
  it('staff without MFA -> 401 mfa_required (before any permission check)', () => {
    const fn = run(user({ mfaVerified: false }), needsRequests);
    expect(status(fn)).toBe('401');
    expect(codeOf(fn)).toBe('mfa_required');
  });
  it('missing permission -> 403; held permission -> allowed', () => {
    const instructor = user({ roles: ['instructor'] });
    expect(status(run(instructor, needsRequests))).toBe('403');
    expect(status(run(instructor, { [PERMISSIONS_KEY]: ['academy.submissions:review'] }))).toBe(200);
    expect(status(run(user(), needsRequests))).toBe(200);
  });
  it('is deny-by-default: an undeclared route is refused even for an MFA-verified admin', () => {
    expect(status(run(user(), {}))).toBe('403');
  });
  it('StaffOnly admits any verified staff member', () => {
    expect(status(run(user({ roles: ['instructor'] }), { [STAFF_ONLY_KEY]: true }))).toBe(200);
  });
  it('step-up: required fresh within 10 minutes', () => {
    const meta = { ...needsRequests, [STEP_UP_KEY]: true };
    expect(codeOf(run(user({ stepUpAt: null }), meta))).toBe('step_up_required');
    expect(codeOf(run(user({ stepUpAt: new Date(Date.now() - 11 * 60_000) }), meta))).toBe('step_up_required');
    expect(status(run(user({ stepUpAt: new Date(Date.now() - 60_000) }), meta))).toBe(200);
  });
});
