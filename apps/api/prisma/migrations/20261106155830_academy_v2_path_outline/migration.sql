-- AlterTable
ALTER TABLE "academy"."learning_paths" ADD COLUMN     "proposed_modules" JSONB NOT NULL DEFAULT '[]';
