import type { AuthenticatedRequest, AuthenticatedUser } from '../identity/index.js';
import type { AuditContext } from '../platform/index.js';

/** Who is acting and from where, for the audit row written in the service's transaction. */
export function auditContextFor(req: AuthenticatedRequest, auth: AuthenticatedUser): AuditContext {
  return {
    actor: { userId: auth.userId, role: auth.roles.includes('admin') ? 'admin' : 'instructor', sessionId: auth.sessionId },
    requestId: (req as { id?: unknown }).id as string | undefined,
    ip: req.ip,
  };
}
