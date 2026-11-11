import type { AuditViewItem } from "./types";

const PHRASES: Record<string, (target: string) => string> = {
  "academy.request.approved": (t) => `approved access for ${t}`,
  "academy.request.rejected": (t) => `rejected the request from ${t}`,
  "academy.request.email_revealed": (t) => `revealed the email on the request from ${t}`,
  "academy.learner.email_revealed": (t) => `revealed the email of ${t}`,
  "academy.submission.reviewed": (t) => `reviewed ${t}`,
  "identity.invite.created": (t) => `created an invite for ${t}`,
  "identity.invite.revoked": (t) => `revoked the invite for ${t}`,
  "identity.invite.reissued": (t) => `reissued the invite for ${t}`,
  "identity.session.mfa_verified": () => "signed in with TOTP",
};

/** Sentence-style audit row: "<actor> <phrase>". Unknown actions fall back to the action key, never to raw JSON. */
export function auditSentence(item: Pick<AuditViewItem, "action" | "actor_display_name" | "target_label">): string {
  const target = item.target_label ?? "an item";
  const phrase = PHRASES[item.action]?.(target) ?? `${item.action.replace(/[._]/g, " ")} · ${target}`;
  return `${item.actor_display_name} ${phrase}`;
}
