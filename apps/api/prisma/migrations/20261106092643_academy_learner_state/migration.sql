-- Learner state: progress, progress events, assessment attempts. Generated, then extended by hand below.

-- CreateTable
CREATE TABLE "academy"."lesson_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "first_viewed_at" TIMESTAMPTZ(6),
    "last_viewed_at" TIMESTAMPTZ(6),
    "understood_at" TIMESTAMPTZ(6),
    "first_completed_at" TIMESTAMPTZ(6),
    "completed_version_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."progress_events" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "lesson_version_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."assessment_attempts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "lesson_version_id" UUID NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "max_score" INTEGER NOT NULL,
    "percent" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "results" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lesson_progress_lesson_id_idx" ON "academy"."lesson_progress"("lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_progress_user_id_lesson_id_key" ON "academy"."lesson_progress"("user_id", "lesson_id");

-- CreateIndex
CREATE INDEX "progress_events_user_id_lesson_id_occurred_at_idx" ON "academy"."progress_events"("user_id", "lesson_id", "occurred_at");

-- CreateIndex
CREATE INDEX "assessment_attempts_user_id_assessment_id_created_at_idx" ON "academy"."assessment_attempts"("user_id", "assessment_id", "created_at");

-- AddForeignKey
ALTER TABLE "academy"."lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "academy"."lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."progress_events" ADD CONSTRAINT "progress_events_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "academy"."lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "academy"."assessments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- HAND-WRITTEN
-- ---------------------------------------------------------------------------
ALTER TABLE academy.lesson_progress ADD CONSTRAINT lesson_progress_status_check
  CHECK (status IN ('not_started', 'in_progress', 'completed'));
-- A completed row must record WHEN it was first completed.
ALTER TABLE academy.lesson_progress ADD CONSTRAINT lesson_progress_completed_has_timestamp
  CHECK (status <> 'completed' OR first_completed_at IS NOT NULL);
ALTER TABLE academy.progress_events ADD CONSTRAINT progress_events_type_check
  CHECK (type IN ('viewed', 'understood', 'assessment_passed', 'completed'));
ALTER TABLE academy.assessment_attempts ADD CONSTRAINT assessment_attempts_score_range
  CHECK (score >= 0 AND score <= max_score AND percent BETWEEN 0 AND 100);

-- first_completed_at is write-once: once set it can never be changed or cleared,
-- so "revisiting" a lesson can never erase the completion history.
CREATE OR REPLACE FUNCTION academy.keep_first_completed_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.first_completed_at IS NOT NULL AND NEW.first_completed_at IS DISTINCT FROM OLD.first_completed_at THEN
    RAISE EXCEPTION 'first_completed_at is write-once' USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER lesson_progress_keep_first_completed BEFORE UPDATE ON academy.lesson_progress
  FOR EACH ROW EXECUTE FUNCTION academy.keep_first_completed_at();

-- Attempts and events are append-only: never overwritten, never deleted.
CREATE TRIGGER assessment_attempts_immutable BEFORE UPDATE OR DELETE ON academy.assessment_attempts
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
CREATE TRIGGER progress_events_immutable BEFORE UPDATE OR DELETE ON academy.progress_events
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
