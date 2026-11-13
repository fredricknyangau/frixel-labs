-- ADR-0022 slice B: index for the learning-signals queries (per-lesson attempts in a date window, most-missed questions).
-- Additive and forward-only; no existing object is altered. Matches the @@index in schema.prisma.
-- EXPLAIN (ANALYZE, BUFFERS) on 100,000 synthetic attempts over 20 lessons, rolled back:
--   attempts per lesson in a window: Seq Scan on assessment_attempts x20, 32,840 buffers
--     -> Bitmap Index Scan on (lesson_version_id, created_at), 71 ms total for 100,000 matching rows.
--   Per-lesson progress already uses lesson_progress_lesson_id_idx (Bitmap Index Scan, 100,000 rows, 1,661 buffers).
-- CREATE INDEX takes a SHARE lock (writes to the table wait while it builds); attempts are tiny at pilot size.
-- Revisit with CONCURRENTLY if the table ever holds millions of rows.

CREATE INDEX "assessment_attempts_lesson_version_id_created_at_idx" ON "academy"."assessment_attempts"("lesson_version_id", "created_at");
