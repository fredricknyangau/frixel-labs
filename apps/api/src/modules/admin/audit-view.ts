import type { IdentityService } from '../identity/index.js';
import { maskEmail, maskEmailsDeep, type AuditEventRecord } from '../platform/index.js';

/**
 * The shape the admin API returns for an audit row. One mapper for GET /admin/audit and the Home
 * "recent activity" block, so they cannot drift. The audit table stores ids only; names come from
 * Identity's public interface.
 */
export async function withActors(items: readonly AuditEventRecord[], identity: IdentityService) {
  const people = await identity.getUserSummaries(items.flatMap((i) => (i.actorUserId ? [i.actorUserId] : [])));
  return items.map((i) => {
    const p = i.actorUserId ? people.get(i.actorUserId) : undefined;
    return { ...i, actor: p ? { displayName: p.displayName, email: p.email } : null };
  });
}

export type AuditArea = 'academy' | 'platform';

/** `academy.*` -> academy; `identity.*` and `platform.*` (and anything else) -> platform (api-contract, Changed in v2). */
export function auditArea(action: string): AuditArea {
  return action.startsWith('academy.') ? 'academy' : 'platform';
}

const TYPE_LABELS: Record<string, string> = { user: 'User', invite: 'Invite', access_request: 'Access request', project: 'Project', submission: 'Submission' };

function snapshotEmail(item: AuditEventRecord): string | null {
  for (const snap of [item.after, item.before]) {
    const email = snap && typeof snap === 'object' ? (snap as Record<string, unknown>).email : null;
    if (typeof email === 'string' && email.includes('@')) return maskEmail(email);
  }
  return null;
}

/**
 * The audit row as the admin API returns it from v2 on: every email anywhere in the row is masked
 * (ADR-0021), the actor appears as a display name only, and `area` / `target_label` are added.
 * `target_label`: a user's display name, else the masked email recorded in the snapshot, else "<Type> <id prefix>".
 */
export async function toAuditView(items: readonly AuditEventRecord[], identity: IdentityService) {
  const ids = items.flatMap((i) => [...(i.actorUserId ? [i.actorUserId] : []), ...(i.targetType === 'user' && i.targetId ? [i.targetId] : [])]);
  const people = await identity.getUserSummaries([...new Set(ids)]);
  return items.map((i) => {
    const actor = i.actorUserId ? people.get(i.actorUserId) : undefined;
    const target = i.targetType === 'user' && i.targetId ? people.get(i.targetId) : undefined;
    const typeLabel = (i.targetType && TYPE_LABELS[i.targetType]) ?? i.targetType ?? 'Item';
    const label = target?.displayName ?? snapshotEmail(i) ?? (i.targetId ? `${typeLabel} ${i.targetId.slice(0, 8)}` : null);
    return {
      ...maskEmailsDeep(i),
      area: auditArea(i.action),
      actor_display_name: actor?.displayName ?? (i.actorUserId ? 'Former staff member' : 'System'),
      target_label: label,
    };
  });
}
