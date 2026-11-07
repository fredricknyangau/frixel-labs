-- AlterTable
ALTER TABLE "academy"."study_sessions" ADD COLUMN     "clarity_rating" SMALLINT;

-- CreateTable
CREATE TABLE "academy"."lesson_notes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."pilot_feedback" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "page" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pilot_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lesson_notes_user_id_lesson_id_idx" ON "academy"."lesson_notes"("user_id", "lesson_id");

-- CreateIndex
CREATE INDEX "pilot_feedback_user_id_created_at_idx" ON "academy"."pilot_feedback"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "academy"."lesson_notes" ADD CONSTRAINT "lesson_notes_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "academy"."lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Academy v3 (prototype migration). Hand-written CHECKs: Prisma cannot express them.
-- ---------------------------------------------------------------------------

-- Margin notes: 1-280 characters, owner-only (the service filters on user_id; ADR-0017).
ALTER TABLE academy.lesson_notes
  ADD CONSTRAINT lesson_notes_text_len CHECK (char_length(text) BETWEEN 1 AND 280);

-- Clarity rating: 1..5, NULL until the learner rates the session.
ALTER TABLE academy.study_sessions
  ADD CONSTRAINT study_sessions_clarity_rating_check CHECK (clarity_rating IS NULL OR clarity_rating BETWEEN 1 AND 5);

-- Pilot feedback: 1-2000 characters of text; the page path is short.
ALTER TABLE academy.pilot_feedback
  ADD CONSTRAINT pilot_feedback_text_len CHECK (char_length(text) BETWEEN 1 AND 2000),
  ADD CONSTRAINT pilot_feedback_page_len CHECK (char_length(page) <= 200);
