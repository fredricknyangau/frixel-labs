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
  /** ADR-0023: whether the invite email was queued. `not_configured` means copy the link. */
  email?: "queued" | "not_configured";
}

/** POST /admin/access-requests/decisions (contract section 4, with the B4 `failed` outcome). */
export interface BatchDecisionItem {
  id: string;
  outcome: "approved" | "rejected" | "already_decided" | "not_found" | "failed";
  invite: null | { id: string; email_masked: string; expires_at: string; link: string; email?: "queued" | "not_configured" };
  request_id: string;
  error: null | { code: string; message: string };
}

export interface SearchGroup {
  kind: "access_request" | "learner" | "person" | "course";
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

export interface ProductRow {
  id: string;
  name: string;
  stage: "live" | "pilot" | "pre_launch" | "internal";
  summary: string;
  publicUrl: string | null;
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

export type BadgeKey = "pending_requests" | "submissions_awaiting" | "new_leads";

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
  actorRole?: string | null;
  targetType?: string | null;
  targetId?: string | null;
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
    key: "pending_requests" | "submissions_awaiting" | "defenses_to_record" | "invites_expiring_24h" | "new_leads";
    area: "academy" | "site";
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

/* ---- Academy management, slice A (docs/04-product/admin/academy/api-contract.md) ---- */
export interface LiveVersion {
  version: number;
  published_at: string;
  git_sha: string | null;
}

export interface AcademyCourse {
  slug: string;
  title: string;
  summary: string;
  status: string;
  status_label: string | null;
  review_status: string;
  self_enrol: boolean;
  owner_name: string;
  reviewer_name: string | null;
  live_version: LiveVersion | null;
  module_count: number;
  lesson_count: number;
  active_enrolments: number;
}

export interface AcademyPath {
  slug: string;
  title: string;
  status: string;
  review_status: string;
  courses: Array<{ slug: string; position: number; optional: boolean }>;
}

export interface AcademyCoursesResponse {
  paths: AcademyPath[];
  courses: AcademyCourse[];
}

export interface AcademyCourseDetail {
  course: AcademyCourse;
  modules: Array<{
    slug: string;
    title: string;
    position: number;
    lessons: Array<{
      slug: string;
      title: string;
      position: number;
      estimated_minutes: number;
      live_version: null | (LiveVersion & { review_status: string });
      assessment: null | { pass_mark_percent: number; question_count: number; attempts_allowed: number | null };
    }>;
  }>;
  versions: Array<{ version: number; published_at: string; git_sha: string | null; content_hash: string }>;
}

export interface CourseEnrolment {
  user_id: string;
  display_name: string;
  email_masked: string;
  source: string;
  granted_by: string;
  created_at: string;
  revoked_at: string | null;
}

export type PublishRunStatus = "running" | "succeeded" | "failed" | "dry_run";

export interface PublishRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: PublishRunStatus;
  trigger: "ci" | "cli";
  actor: string;
  git_sha: string | null;
  summary: Partial<{ courses_created: number; courses_unchanged: number; lessons_created: number; lessons_unchanged: number; paths: number; guides: number }>;
  error: string | null;
}

export interface ContentStatus {
  live: null | { git_sha: string | null; finished_at: string; run_id: string };
  latest_run: null | { id: string; status: PublishRunStatus; started_at: string; git_sha: string | null; error: string | null };
  stale_running: boolean;
}

/* ---- Academy management, slice B ---- */
export interface LessonInsight {
  lesson_slug: string;
  title: string;
  module_title: string;
  position: number;
  learners_started: number;
  learners_completed: number;
  completion_rate: number | null;
  median_minutes_to_complete: number | null;
  attempts: number;
  learners_attempted: number;
  pass_rate: number | null;
}

export interface LessonInsightsResponse {
  course: { slug: string; title: string };
  window: { from: string; to: string };
  lessons: LessonInsight[];
}

export interface QuestionInsight {
  lesson_slug: string;
  lesson_title: string;
  question_position: number;
  prompt_excerpt: string;
  answered: number;
  wrong_rate: number;
}

export interface LearnerProgressRow {
  course_slug: string;
  lesson_slug: string;
  lesson_title: string;
  module_title: string;
  status: "not_started" | "in_progress" | "completed";
  first_viewed_at: string | null;
  first_completed_at: string | null;
}

export interface LearnerAttemptRow {
  course_slug: string;
  lesson_slug: string;
  attempt_number: number;
  percent: number;
  passed: boolean;
  created_at: string;
}

/* ---- Academy management, slice C ---- */
export type FeedbackStatus = "new" | "planned" | "done" | "wont_do";

export interface FeedbackItem {
  id: string;
  created_at: string;
  page: string;
  text: string;
  status: FeedbackStatus;
  staff_note: string;
  triaged_at: string | null;
  learner: { user_id: string; display_name: string; email_masked: string };
}

export interface PortfolioRow {
  id: string;
  slug: string;
  headline: string;
  item_count: number;
  consented_at: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  public_url: string;
  learner: { user_id: string; display_name: string; email_masked: string };
}

export interface CapstoneDefinitionRow {
  slug: string;
  title: string;
  level: string;
  path_slug: string;
  projects: number;
  by_stage: Array<{ stage: number; stage_key: string; in_progress: number; submitted: number; accepted: number }>;
}

export interface CapstoneProjectRow {
  project_id: string;
  title: string;
  learner: { user_id: string; display_name: string; email_masked: string };
  current_stage: number;
  current_stage_key: string;
  status: string;
  last_submission_at: string | null;
}

export type OutcomeFigure = { status: "ok"; value: number; learners: number } | { status: "not_enough_data"; message: string };

export interface OutcomesPreview {
  asOf: string;
  as_of: string;
  suppressed: number;
  minimumLearnersPerFigure: number;
  figures: Record<string, OutcomeFigure>;
  notes: string[];
}

/* ---- Academy management, slice D ---- */
export interface PersonRow {
  id: string;
  display_name: string;
  email_masked: string;
  roles: string[];
  status: "active" | "disabled";
  created_at: string;
  areas: Array<"academy">;
}

export interface PersonDetail {
  id: string;
  display_name: string;
  email_masked: string;
  roles: string[];
  status: "active" | "disabled";
  created_at: string;
  academy: null | { enrolments: number; access_requests: number; invites: number; has_portfolio: boolean };
  active_courses: string[];
}

/** GET /admin/messages (ADR-0023). Never carries a payload or a full address. */
export interface OutboundMessage {
  id: string;
  kind: string;
  channel: "email" | "telegram";
  recipient: string;
  status: "pending" | "sending" | "sent" | "dead";
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface MessagesPage {
  items: OutboundMessage[];
  next_cursor: string | null;
  counts: Record<"pending" | "sending" | "sent" | "dead", number>;
}

export type LeadStatus = "new" | "contacted" | "closed";

/** GET /admin/site/leads (list rows). The email is always masked. */
export interface LeadRow {
  id: string;
  name: string;
  email_masked: string;
  organisation: string | null;
  stage: string;
  context: string | null;
  status: LeadStatus;
  createdAt: string;
}

export interface LeadDetail extends LeadRow {
  building: string;
  need: string;
  staff_note: string;
  updatedAt: string;
}

export interface LeadsPage {
  items: LeadRow[];
  next_cursor: string | null;
  counts: Record<LeadStatus, number>;
}
