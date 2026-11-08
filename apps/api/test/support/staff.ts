import { base32Decode, hotp, timeStep } from '../../src/modules/identity/domain/totp.js';
import { EnrolmentTokenService } from '../../src/modules/identity/services/enrolment-token.service.js';
import type { TestApp } from './app.js';
import { cookieFrom, createLearner, login, ORIGIN, post, STRONG_PASSWORD } from './http.js';

/** TOTP code for the secret at (current step + offset). Offsets -1..+1 are accepted by the server. */
export const codeFor = (secret: Buffer, offset = 0, now = new Date()) => hotp(secret, timeStep(now) + offset);

/** Issues the operator-issued enrolment code for a staff account (what `issue-staff-enrolment` does). */
export async function issueEnrolmentToken(t: TestApp, email: string): Promise<string> {
  return (await t.app.get(EnrolmentTokenService, { strict: false }).issue({ email, createdBy: 'test' })).token;
}

export interface Staff {
  userId: string;
  email: string;
  role: 'admin' | 'instructor';
  secret: Buffer;
  recoveryCodes: string[];
  /** MFA-verified session cookie. */
  cookie: string;
}

/**
 * Creates a staff user and completes enrolment. Enrolment consumes step -1, so a later
 * sign-in can use step 0 and a step-up step +1 (each must be strictly newer: replay protection).
 */
export async function createStaff(t: TestApp, email: string, role: 'admin' | 'instructor' = 'admin'): Promise<Staff> {
  const { userId } = await createLearner(t, email, { role });
  const enrolmentToken = await issueEnrolmentToken(t, email);
  const signedIn = await login(t, email);
  let cookie = cookieFrom(signedIn);
  const begin = await post(t.app, '/api/v1/auth/mfa/enrol/begin').set('Cookie', cookie).send({ password: STRONG_PASSWORD, enrolmentToken }).expect(200);
  const secret = base32Decode(begin.body.secret as string);
  const confirm = await post(t.app, '/api/v1/auth/mfa/enrol/confirm').set('Cookie', cookie).send({ code: codeFor(secret, -1), enrolmentToken }).expect(200);
  cookie = cookieFrom(confirm);
  return { userId, email, role, secret, recoveryCodes: confirm.body.recoveryCodes as string[], cookie };
}

/** Password login then MFA verify with a recovery code (always available, no step bookkeeping). */
export async function signInWithRecovery(t: TestApp, staff: Staff, recoveryCode: string): Promise<string> {
  const cookie = cookieFrom(await login(t, staff.email));
  const res = await post(t.app, '/api/v1/auth/mfa/verify').set('Cookie', cookie).send({ recoveryCode }).expect(200);
  return cookieFrom(res);
}

export { ORIGIN };
