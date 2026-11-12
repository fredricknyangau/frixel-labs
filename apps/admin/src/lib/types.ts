/** Shapes of the API responses the console reads. The API is the contract; keep these in step with it. */
export interface Me {
  user: { id: string; email: string; displayName: string; roles: string[] };
  permissions: string[];
}

export interface AccessRequest {
  id: string;
  name: string;
  email_masked: string;
  courseSlug: string | null;
  experienceLevel: string;
  hoursPerWeek: string;
  device: string;
  motivation: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  /** Set once decided (B3); null while pending. */
  decided_by_display_name?: string | null;
  decided_at?: string | null;
  reason?: string | null;
  decision: null | { decidedAt: string; decidedBy: string; reason: string; courseSlug: string | null; inviteId: string | null };
}

export interface Invite {
  id: string;
  email_masked: string;
  role: string;
  status: "open" | "used" | "expired" | "revoked";
  courseSlug: string | null;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
}

export interface IssuedInvite {
  id: string;
  /** B4: the API returns the masked address on invite create/reissue/decision. Never displayed here; kept for typing only. */
  email_masked?: string;
  expires_at: string;
  link: string;
}

/** POST /admin/access-requests/decisions (contract section 4, with the B4 `failed` outcome). */
export interface BatchDecisionItem {
  id: string;
  outcome: "approved" | "rejected" | "already_decided" | "not_found" | "failed";
  invite: null | { id: string; email_masked: string; expires_at: string; link: string };
  request_id: string;
  error: null | { code: string; message: string };
}

export interface SearchGroup {
  kind: "access_request" | "learner";
  items: Array<{ id: string; label: string; sublabel: string; href: string }>;
}

export interface SearchResponse {
  groups: SearchGroup[];
}

export interface Enrolment {
  courseSlug: string;
  since: string;
  revokedAt: string | null;
  completedLessons: number;
  totalLessons: number;
}

export interface LearnerRow {
  id: string;
  email_masked: string;
  displayName: string;
  status: "active" | "disabled";
  createdAt: string;
  enrolments: Enrolment[];
}

export interface CapstoneStatus {
  projectId: string;
  definitionSlug: string;
  title: string;
  stages: { stage: number; stageKey: string; status: string }[];
  lastDefenseOutcome: string | null;
}

export interface Submission {
  id: string;
  projectId: string;
  projectTitle: string;
  learner: { id: string; displayName: string; email_masked: string | null };
  stage: number;
  stageKey: string;
  version: number;
  links: string[];
  message: string;
  submittedAt: string;
  review: null | { reviewer: string; decision: string; scores: Record<string, number>; feedback: string; reviewedAt: string };
}

export interface ProjectRow {
  id: string;
  title: string;
  definitionTitle: string;
  learner: { id: string; displayName: string; email_masked: string | null };
  stages: { stage: number; stageKey: string; status: string }[];
  defenses: { id: string; format: string; outcome: string; recordedAt: string }[];
}

export interface StaffMember {
  id: string;
  email_masked: string;
  /** Present only on the caller's own row. */
  email?: string;
  displayName: string;
  status: "active" | "disabled";
  roles: string[];
  mfaEnrolled: boolean;
  activeSessions: number;
  lastSeenAt: string | null;
}

export interface OwnSession {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  mfaVerified: boolean;
  current: boolean;
}

export interface AuditItem {
  id: string;
  createdAt: string;
  actorUserId: string | null;
  actorRole: string | null;
  actor: { displayName: string; email: string } | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  requestId: string | null;
}

export interface ProductRow {
  id: string;
  name: string;
  stage: "live" | "pilot" | "pre_launch" | "internal";
  summary: string;
  checkedAt: string;
  healthResult: { state: "up" | "down" | "not_configured"; httpStatus: number | null; latencyMs: number | null; reason: string | null };
}

export type Stage = "platform" | "live" | "pilot" | "pre_launch";

export interface RegistryNavItem {
  key: string;
  label: string;
  href: string;
  available: boolean;
  unavailable_reason: string | null;
  badge: "pending_requests" | "submissions_awaiting" | null;
}

export interface RegistryArea {
  id: "platform" | "academy" | "site" | "brand" | "connect" | "kukufiti";
  name: string;
  mono: string;
  stage: Stage;
  summary: string;
  base_path: string;
  nav: RegistryNavItem[];
}

export interface RegistryResponse {
  areas: RegistryArea[];
}

export type BadgeKey = "pending_requests" | "submissions_awaiting";

/** Audit row as served by GET /admin/home (recent_activity) and, from B3, GET /admin/audit. Emails are always masked. */
export interface AuditViewItem {
  id: string;
  createdAt: string;
  action: string;
  area: "academy" | "platform";
  actor_display_name: string;
  target_label: string | null;
  reason: string | null;
  requestId?: string | null;
}

export interface HomeTile {
  key: "active_learners" | "lessons_completed" | "median_hours_to_decision" | "invites_accepted";
  label: string;
  value: number;
  of: number | null;
  prior: number | null;
  series: number[];
  unit: "count" | "hours";
}

export interface HomeResponse {
  generated_at: string;
  attention: Array<{
    key: "pending_requests" | "submissions_awaiting" | "defenses_to_record" | "invites_expiring_24h";
    area: "academy";
    count: number;
    label: string;
    detail: string | null;
    href: string;
  }>;
  badges: Record<BadgeKey, number | null>;
  academy_pilot: null | { window_days: 7; tiles: HomeTile[] };
  recent_activity: null | AuditViewItem[];
}

export interface FunnelResponse {
  since: string;
  steps: Array<{
    key: "requested" | "approved" | "accepted_invite" | "finished_lesson_1" | "active_7d";
    label: string;
    count: number;
  }>;
}
