-- AlterTable
ALTER TABLE "academy"."capstone_definitions" ADD COLUMN     "client_brief" JSONB;

-- CreateTable
CREATE TABLE "academy"."learner_preferences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "plain_reading" BOOLEAN NOT NULL DEFAULT false,
    "paper_theme" TEXT NOT NULL DEFAULT 'cream',
    "default_method_id" UUID,
    "focus_minutes" INTEGER NOT NULL DEFAULT 25,
    "break_minutes" INTEGER NOT NULL DEFAULT 5,
    "weekly_session_target" INTEGER NOT NULL DEFAULT 3,
    "experience_level" TEXT,
    "onboarding_completed_at" TIMESTAMPTZ(6),
    "read_aloud_code" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "learner_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."study_methods" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "best_for" TEXT NOT NULL,
    "how_to" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "study_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."method_trials" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "method_id" UUID NOT NULL,
    "sessions_target" INTEGER NOT NULL DEFAULT 3,
    "status" TEXT NOT NULL DEFAULT 'trying',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "method_trials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."method_trial_feedback" (
    "id" UUID NOT NULL,
    "trial_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "rating" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "method_trial_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."study_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "course_id" UUID,
    "lesson_id" UUID,
    "goal_text" TEXT NOT NULL DEFAULT '',
    "outcome_keys" JSONB NOT NULL DEFAULT '[]',
    "planned_minutes" INTEGER NOT NULL DEFAULT 25,
    "method_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "study_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."focus_blocks" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "planned_end_at" TIMESTAMPTZ(6) NOT NULL,
    "paused_at" TIMESTAMPTZ(6),
    "paused_total_ms" BIGINT NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),

    CONSTRAINT "focus_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."journal_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "learned" TEXT NOT NULL DEFAULT '',
    "hard" TEXT NOT NULL DEFAULT '',
    "next" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."review_items" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "question_id" UUID,
    "lesson_id" UUID,
    "box" INTEGER NOT NULL DEFAULT 1,
    "due_at" TIMESTAMPTZ(6) NOT NULL,
    "last_result" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "review_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."map_twigs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "map_twigs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."setup_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "step_key" TEXT NOT NULL,
    "done_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setup_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."reflection_responses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "response" TEXT NOT NULL,
    "self_rating" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reflection_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."competencies" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "job_task" TEXT NOT NULL,

    CONSTRAINT "competencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."lesson_competencies" (
    "lesson_id" UUID NOT NULL,
    "competency_id" UUID NOT NULL,
    "outcomes" JSONB NOT NULL,

    CONSTRAINT "lesson_competencies_pkey" PRIMARY KEY ("lesson_id","competency_id")
);

-- CreateTable
CREATE TABLE "academy"."access_requests" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "course_slug" TEXT,
    "course_key" TEXT NOT NULL DEFAULT '',
    "experience_level" TEXT NOT NULL,
    "hours_per_week" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "motivation" TEXT NOT NULL,
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "window_bucket" INTEGER NOT NULL,
    "ip_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."portfolios" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "headline" TEXT NOT NULL DEFAULT '',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "consented_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "portfolios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."portfolio_items" (
    "id" UUID NOT NULL,
    "portfolio_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "ref_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "portfolio_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."decision_records" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "record_key" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "options" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "consequences" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decision_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."ai_use_disclosures" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "tools_used" TEXT NOT NULL,
    "used_for" TEXT NOT NULL,
    "verified" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_use_disclosures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."capstone_defenses" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "format" TEXT NOT NULL,
    "recording_url" TEXT,
    "reviewer_questions" JSONB NOT NULL,
    "change_task_result" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "reviewer" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capstone_defenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "learner_preferences_user_id_key" ON "academy"."learner_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "study_methods_slug_key" ON "academy"."study_methods"("slug");

-- CreateIndex
CREATE INDEX "method_trials_user_id_status_idx" ON "academy"."method_trials"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "method_trial_feedback_trial_id_session_id_key" ON "academy"."method_trial_feedback"("trial_id", "session_id");

-- CreateIndex
CREATE INDEX "study_sessions_user_id_created_at_idx" ON "academy"."study_sessions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "focus_blocks_session_id_idx" ON "academy"."focus_blocks"("session_id");

-- CreateIndex
CREATE INDEX "journal_entries_user_id_created_at_idx" ON "academy"."journal_entries"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "review_items_user_id_due_at_idx" ON "academy"."review_items"("user_id", "due_at");

-- CreateIndex
CREATE INDEX "map_twigs_user_id_lesson_id_idx" ON "academy"."map_twigs"("user_id", "lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "setup_progress_user_id_step_key_key" ON "academy"."setup_progress"("user_id", "step_key");

-- CreateIndex
CREATE INDEX "reflection_responses_user_id_question_id_idx" ON "academy"."reflection_responses"("user_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "competencies_slug_key" ON "academy"."competencies"("slug");

-- CreateIndex
CREATE INDEX "lesson_competencies_competency_id_idx" ON "academy"."lesson_competencies"("competency_id");

-- CreateIndex
CREATE INDEX "access_requests_ip_hash_created_at_idx" ON "academy"."access_requests"("ip_hash", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_email_course_key_window_bucket_key" ON "academy"."access_requests"("email", "course_key", "window_bucket");

-- CreateIndex
CREATE UNIQUE INDEX "portfolios_user_id_key" ON "academy"."portfolios"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "portfolios_slug_key" ON "academy"."portfolios"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_items_portfolio_id_kind_ref_id_key" ON "academy"."portfolio_items"("portfolio_id", "kind", "ref_id");

-- CreateIndex
CREATE INDEX "decision_records_project_id_idx" ON "academy"."decision_records"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "decision_records_record_key_version_key" ON "academy"."decision_records"("record_key", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ai_use_disclosures_project_id_key" ON "academy"."ai_use_disclosures"("project_id");

-- CreateIndex
CREATE INDEX "capstone_defenses_project_id_idx" ON "academy"."capstone_defenses"("project_id");

-- AddForeignKey
ALTER TABLE "academy"."learner_preferences" ADD CONSTRAINT "learner_preferences_default_method_id_fkey" FOREIGN KEY ("default_method_id") REFERENCES "academy"."study_methods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."method_trials" ADD CONSTRAINT "method_trials_method_id_fkey" FOREIGN KEY ("method_id") REFERENCES "academy"."study_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."method_trial_feedback" ADD CONSTRAINT "method_trial_feedback_trial_id_fkey" FOREIGN KEY ("trial_id") REFERENCES "academy"."method_trials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."method_trial_feedback" ADD CONSTRAINT "method_trial_feedback_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academy"."study_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."study_sessions" ADD CONSTRAINT "study_sessions_method_id_fkey" FOREIGN KEY ("method_id") REFERENCES "academy"."study_methods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."focus_blocks" ADD CONSTRAINT "focus_blocks_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academy"."study_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."journal_entries" ADD CONSTRAINT "journal_entries_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academy"."study_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."review_items" ADD CONSTRAINT "review_items_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "academy"."questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."map_twigs" ADD CONSTRAINT "map_twigs_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "academy"."lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."reflection_responses" ADD CONSTRAINT "reflection_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "academy"."questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."lesson_competencies" ADD CONSTRAINT "lesson_competencies_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "academy"."lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."lesson_competencies" ADD CONSTRAINT "lesson_competencies_competency_id_fkey" FOREIGN KEY ("competency_id") REFERENCES "academy"."competencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."portfolio_items" ADD CONSTRAINT "portfolio_items_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "academy"."portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."decision_records" ADD CONSTRAINT "decision_records_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "academy"."learner_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."ai_use_disclosures" ADD CONSTRAINT "ai_use_disclosures_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "academy"."learner_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."capstone_defenses" ADD CONSTRAINT "capstone_defenses_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "academy"."learner_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written additions (reviewed) --------------------------------------
-- Prisma cannot express CHECK constraints, partial unique indexes or triggers.

-- New question types (doc 11 §3 / Part 4). explain_why is never auto-scored (service rule).
ALTER TABLE academy.questions DROP CONSTRAINT questions_type_check;
ALTER TABLE academy.questions ADD CONSTRAINT questions_type_check
  CHECK (type IN ('single_choice','multiple_select','true_false','debug_scenario','explain_why'));

-- Preferences
ALTER TABLE academy.learner_preferences
  ADD CONSTRAINT learner_preferences_paper_theme_check CHECK (paper_theme IN ('cream','graph')),
  ADD CONSTRAINT learner_preferences_focus_check CHECK (focus_minutes IN (12,25,50)),
  ADD CONSTRAINT learner_preferences_break_check CHECK (break_minutes IN (3,5,10)),
  ADD CONSTRAINT learner_preferences_weekly_check CHECK (weekly_session_target BETWEEN 1 AND 14),
  ADD CONSTRAINT learner_preferences_experience_check
    CHECK (experience_level IS NULL OR experience_level IN ('new_to_tech','some_experience','working_developer'));

-- Method trials: one `trying` trial per (user, method); feedback rating domain.
ALTER TABLE academy.method_trials
  ADD CONSTRAINT method_trials_status_check CHECK (status IN ('trying','kept','dropped')),
  ADD CONSTRAINT method_trials_target_check CHECK (sessions_target BETWEEN 1 AND 10),
  ADD CONSTRAINT method_trials_end_check CHECK ((status = 'trying') = (ended_at IS NULL));
CREATE UNIQUE INDEX method_trials_one_trying_per_method
  ON academy.method_trials (user_id, method_id) WHERE status = 'trying';
ALTER TABLE academy.method_trial_feedback
  ADD CONSTRAINT method_trial_feedback_rating_check CHECK (rating IN ('helped','somewhat','not'));

-- Study sessions
ALTER TABLE academy.study_sessions
  ADD CONSTRAINT study_sessions_status_check CHECK (status IN ('planned','active','completed','abandoned')),
  ADD CONSTRAINT study_sessions_goal_len CHECK (char_length(goal_text) <= 500),
  ADD CONSTRAINT study_sessions_minutes_check CHECK (planned_minutes BETWEEN 5 AND 240),
  ADD CONSTRAINT study_sessions_time_order CHECK (ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at);

-- Focus blocks: the server is authoritative; time can't run backwards; at most ONE open block per user
-- (two devices cannot run two active blocks).
ALTER TABLE academy.focus_blocks
  ADD CONSTRAINT focus_blocks_kind_check CHECK (kind IN ('focus','break')),
  ADD CONSTRAINT focus_blocks_planned_after_start CHECK (planned_end_at > started_at),
  ADD CONSTRAINT focus_blocks_completed_after_start CHECK (completed_at IS NULL OR completed_at >= started_at),
  ADD CONSTRAINT focus_blocks_cancelled_after_start CHECK (cancelled_at IS NULL OR cancelled_at >= started_at),
  ADD CONSTRAINT focus_blocks_not_both CHECK (completed_at IS NULL OR cancelled_at IS NULL),
  ADD CONSTRAINT focus_blocks_paused_nonneg CHECK (paused_total_ms >= 0);
CREATE UNIQUE INDEX focus_blocks_one_open_per_user
  ON academy.focus_blocks (user_id) WHERE completed_at IS NULL AND cancelled_at IS NULL;

-- Journal
ALTER TABLE academy.journal_entries
  ADD CONSTRAINT journal_entries_learned_len CHECK (char_length(learned) <= 2000),
  ADD CONSTRAINT journal_entries_hard_len CHECK (char_length(hard) <= 2000),
  ADD CONSTRAINT journal_entries_next_len CHECK (char_length(next) <= 2000);

-- Review items: Leitner box, exactly one subject, one item per (user, question/lesson).
ALTER TABLE academy.review_items
  ADD CONSTRAINT review_items_box_check CHECK (box BETWEEN 1 AND 5),
  ADD CONSTRAINT review_items_result_check CHECK (last_result IS NULL OR last_result IN ('correct','missed')),
  ADD CONSTRAINT review_items_one_subject CHECK ((question_id IS NOT NULL) <> (lesson_id IS NOT NULL));
CREATE UNIQUE INDEX review_items_user_question ON academy.review_items (user_id, question_id) WHERE question_id IS NOT NULL;
CREATE UNIQUE INDEX review_items_user_lesson ON academy.review_items (user_id, lesson_id) WHERE lesson_id IS NOT NULL;

-- Twigs, reflections
ALTER TABLE academy.map_twigs ADD CONSTRAINT map_twigs_text_len CHECK (char_length(text) BETWEEN 1 AND 140);
ALTER TABLE academy.reflection_responses
  ADD CONSTRAINT reflection_responses_len CHECK (char_length(response) BETWEEN 1 AND 4000),
  ADD CONSTRAINT reflection_responses_rating_check CHECK (self_rating IS NULL OR self_rating IN ('got_it','partly','not_yet'));

-- Access requests (stores only the fields listed in /privacy)
ALTER TABLE academy.access_requests
  ADD CONSTRAINT access_requests_experience_check CHECK (experience_level IN ('new_to_tech','some_experience','working_developer')),
  ADD CONSTRAINT access_requests_hours_check CHECK (hours_per_week IN ('1-3','4-7','8-14','15+')),
  ADD CONSTRAINT access_requests_device_check CHECK (device IN ('phone','laptop','both')),
  ADD CONSTRAINT access_requests_motivation_len CHECK (char_length(motivation) <= 500),
  ADD CONSTRAINT access_requests_name_len CHECK (char_length(name) BETWEEN 1 AND 120);

-- Portfolios: public only with consent and not revoked (ADR-0017 §3).
ALTER TABLE academy.portfolios
  ADD CONSTRAINT portfolios_slug_format CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  ADD CONSTRAINT portfolios_headline_len CHECK (char_length(headline) <= 120),
  ADD CONSTRAINT portfolios_public_needs_consent CHECK (NOT is_public OR (consented_at IS NOT NULL AND revoked_at IS NULL));
ALTER TABLE academy.portfolio_items
  ADD CONSTRAINT portfolio_items_kind_check CHECK (kind IN ('capstone_project','decision_record','milestone_review'));

-- Capstone extensions
CREATE TRIGGER decision_records_immutable BEFORE UPDATE OR DELETE ON academy.decision_records
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
CREATE TRIGGER capstone_defenses_immutable BEFORE UPDATE OR DELETE ON academy.capstone_defenses
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
ALTER TABLE academy.decision_records ADD CONSTRAINT decision_records_version_positive CHECK (version >= 1);
ALTER TABLE academy.capstone_defenses
  ADD CONSTRAINT capstone_defenses_format_check CHECK (format IN ('live','recorded')),
  ADD CONSTRAINT capstone_defenses_outcome_check CHECK (outcome IN ('passed','revisit')),
  ADD CONSTRAINT capstone_defenses_recorded_needs_url CHECK (format = 'live' OR recording_url IS NOT NULL);

-- Seed: the six study methods (reference data; doc 11 §2 feature 6, concept). Idempotent.
INSERT INTO academy.study_methods (id, slug, name, best_for, how_to, position) VALUES
  ('0195f000-0000-7000-8000-000000000001','retrieval','Retrieval practice','best for facts','Close your notes and recall before you check.',1),
  ('0195f000-0000-7000-8000-000000000002','spaced','Spaced review','best for retention','Come back to it tomorrow and next week, not just today.',2),
  ('0195f000-0000-7000-8000-000000000003','worked-examples','Worked examples','best when new','Study a full solution, then solve a similar one.',3),
  ('0195f000-0000-7000-8000-000000000004','self-explanation','Self-explanation','best for depth','Say why each step works and what it assumes.',4),
  ('0195f000-0000-7000-8000-000000000005','interleaving','Interleaving','best for choosing','Mix related problems so you learn to tell them apart.',5),
  ('0195f000-0000-7000-8000-000000000006','teach-back','Teach it back','best for gaps','Explain it to someone (or your journal) in plain words.',6)
ON CONFLICT (slug) DO NOTHING;
