-- AlterTable
ALTER TABLE "academy"."answer_options" ADD COLUMN     "feedback_html" TEXT;

-- AlterTable
ALTER TABLE "academy"."course_versions" ADD COLUMN     "capstone_supports" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "academy"."lesson_versions" ADD COLUMN     "project_milestones" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "setup_guide_slug" TEXT;

-- AlterTable
ALTER TABLE "academy"."questions" ADD COLUMN     "hint_html" TEXT;

-- CreateTable
CREATE TABLE "academy"."attempt_reveals" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "revealed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_reveals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."setup_guides" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setup_guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."setup_guide_versions" (
    "id" UUID NOT NULL,
    "guide_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "owner_name" TEXT NOT NULL,
    "reviewer_name" TEXT,
    "review_status" TEXT NOT NULL DEFAULT 'draft',
    "last_verified" TEXT,
    "tested_versions" JSONB NOT NULL,
    "platforms" JSONB NOT NULL,
    "body_html" TEXT NOT NULL,
    "toc" JSONB NOT NULL,
    "content_hash" TEXT NOT NULL,
    "git_sha" TEXT,
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setup_guide_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "attempt_reveals_attempt_id_key" ON "academy"."attempt_reveals"("attempt_id");

-- CreateIndex
CREATE UNIQUE INDEX "setup_guides_slug_key" ON "academy"."setup_guides"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "setup_guide_versions_guide_id_version_key" ON "academy"."setup_guide_versions"("guide_id", "version");

-- AddForeignKey
ALTER TABLE "academy"."attempt_reveals" ADD CONSTRAINT "attempt_reveals_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "academy"."assessment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."setup_guide_versions" ADD CONSTRAINT "setup_guide_versions_guide_id_fkey" FOREIGN KEY ("guide_id") REFERENCES "academy"."setup_guides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written additions (reviewed) --------------------------------------
-- A reveal is a fact about an attempt; attempts are immutable, so the reveal is its own append-only row.
CREATE TRIGGER attempt_reveals_immutable BEFORE UPDATE OR DELETE ON academy.attempt_reveals
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
-- Published guide versions are immutable like lesson versions (ADR-0013).
CREATE TRIGGER setup_guide_versions_immutable BEFORE UPDATE OR DELETE ON academy.setup_guide_versions
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
ALTER TABLE academy.setup_guide_versions ADD CONSTRAINT setup_guide_versions_review_status_check
  CHECK (review_status IN ('draft','in_review','approved'));
