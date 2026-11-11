import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../types.js';

/**
 * Rate limit per signed-in STAFF USER instead of per IP (Admin v2: reveal and search). Use it AFTER
 * SessionGuard so `request.auth` exists; without a session it falls back to the IP, so it can never
 * share one bucket between anonymous callers. Limits are set per route with @Throttle. The store is
 * in memory (one API instance, ADR-0014), so a restart resets the counters.
 */
@Injectable()
export class StaffThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const auth = (req as unknown as AuthenticatedRequest).auth;
    return auth ? `staff:${auth.userId}` : `ip:${String((req as { ip?: string }).ip ?? 'unknown')}`;
  }
}
