import type { OnboardingService } from '../academy/index.js';
import type { IdentityService } from '../identity/index.js';
import { maskEmail, maskEmailsDeep, type AuditEventRecord } from '../platform/index.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuditArea = 'academy' | 'platform';

/** `academy.*` -> academy; `identity.*` and `platform.*` (and anything else) -> platform (api-contract, Changed in v2). */
export function auditArea(action: string): AuditArea {
  return action.startsWith('academy.') ? 'academy' : 'platform';
}

const TYPE_LABELS: Record<string, string> = { user: 'User', invite: 'Invite', access_request: 'Access request', project: 'Project', submission: 'Submission', outbound_message: 'Message', lead: 'Lead' };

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
 * `target_label`: a user's display name or an applicant's name, else the masked email recorded in the snapshot, else "<Type> <id prefix>".
 */
export async function toAuditView(items: readonly AuditEventRecord[], deps: { identity: IdentityService; onboarding: OnboardingService }) {
  const { identity, onboarding } = deps;
  const ids = items.flatMap((i) => [...(i.actorUserId ? [i.actorUserId] : []), ...(i.targetType === 'user' && i.targetId ? [i.targetId] : [])]);
  const requestIds = [...new Set(items.flatMap((i) => (i.targetType === 'access_request' && i.targetId && UUID.test(i.targetId) ? [i.targetId] : [])))];
  const [people, requestNames] = await Promise.all([identity.getUserSummaries([...new Set(ids)]), onboarding.requestLabels(requestIds)]);
  return items.map((i) => {
    const actor = i.actorUserId ? people.get(i.actorUserId) : undefined;
    const target = i.targetType === 'user' && i.targetId ? people.get(i.targetId) : undefined;
    const typeLabel = (i.targetType && TYPE_LABELS[i.targetType]) ?? i.targetType ?? 'Item';
    const requestName = i.targetType === 'access_request' && i.targetId ? requestNames.get(i.targetId) : undefined;
    const label = target?.displayName ?? requestName ?? snapshotEmail(i) ?? (i.targetId ? `${typeLabel} ${i.targetId.slice(0, 8)}` : null);
    return {
      ...maskEmailsDeep(i),
      area: auditArea(i.action),
      actor_display_name: actor?.displayName ?? (i.actorUserId ? 'Former staff member' : 'System'),
      target_label: label,
    };
  });
}
