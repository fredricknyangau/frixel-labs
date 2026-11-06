-- Capstone pilot tables. Generated, then extended by hand below.

-- CreateTable
CREATE TABLE "academy"."capstone_definitions" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "path_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capstone_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."learner_projects" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "definition_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learner_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."milestones" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "stage" INTEGER NOT NULL,
    "stage_key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."milestone_submissions" (
    "id" UUID NOT NULL,
    "milestone_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "links" JSONB NOT NULL,
    "notes" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestone_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academy"."reviews" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "reviewer" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "scores" JSONB NOT NULL,
    "feedback" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "capstone_definitions_slug_key" ON "academy"."capstone_definitions"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "learner_projects_user_id_definition_id_key" ON "academy"."learner_projects"("user_id", "definition_id");

-- CreateIndex
CREATE UNIQUE INDEX "milestones_project_id_stage_key" ON "academy"."milestones"("project_id", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "milestone_submissions_milestone_id_version_key" ON "academy"."milestone_submissions"("milestone_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_submission_id_key" ON "academy"."reviews"("submission_id");

-- AddForeignKey
ALTER TABLE "academy"."capstone_definitions" ADD CONSTRAINT "capstone_definitions_path_id_fkey" FOREIGN KEY ("path_id") REFERENCES "academy"."learning_paths"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."learner_projects" ADD CONSTRAINT "learner_projects_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "academy"."capstone_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "academy"."learner_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."milestone_submissions" ADD CONSTRAINT "milestone_submissions_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "academy"."milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academy"."reviews" ADD CONSTRAINT "reviews_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "academy"."milestone_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- HAND-WRITTEN
ALTER TABLE academy.capstone_definitions ADD CONSTRAINT capstone_definitions_level_check
  CHECK (level IN ('foundation', 'intermediate', 'advanced'));
ALTER TABLE academy.milestones ADD CONSTRAINT milestones_stage_range CHECK (stage BETWEEN 1 AND 8);
ALTER TABLE academy.milestones ADD CONSTRAINT milestones_status_check
  CHECK (status IN ('not_started', 'submitted', 'revision_requested', 'accepted'));
ALTER TABLE academy.reviews ADD CONSTRAINT reviews_decision_check
  CHECK (decision IN ('accepted', 'revision_requested'));
ALTER TABLE academy.milestone_submissions ADD CONSTRAINT milestone_submissions_version_positive CHECK (version >= 1);

-- Evidence and reviews are an audit trail: never edited, never deleted.
CREATE TRIGGER milestone_submissions_immutable BEFORE UPDATE OR DELETE ON academy.milestone_submissions
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
CREATE TRIGGER reviews_immutable BEFORE UPDATE OR DELETE ON academy.reviews
  FOR EACH ROW EXECUTE FUNCTION academy.forbid_modification();
