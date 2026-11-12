-- ADR-0022 slice A: indexes for the new admin read queries. Additive and forward-only; no existing object is altered.
-- Hand-written (the partial index cannot be expressed in schema.prisma; the first matches the schema's @@index).
-- EXPLAIN (ANALYZE, BUFFERS) on 100,000 synthetic enrolments (50,000 in one course) and 50,000 publish runs, rolled back:
--   GET /admin/academy/courses/:slug/enrolments: Parallel Seq Scan + top-N sort, 1,280 buffers, ~308 ms
--     -> Index Scan on (course_id, created_at DESC, id DESC), no sort, 0.09 ms.
--   content-status "last succeeded run": Seq Scan + sort, 516 buffers, ~20 ms -> Index Only Scan on the partial index, 14 buffers, 0.05 ms.
--   The stale-running count (status = 'running') still seq-scans 50,000 rows in ~6 ms; publish_runs gains hundreds of rows a year, so no index.
-- CREATE INDEX takes a SHARE lock (writes to the table wait while it builds); both tables are tiny at pilot size.
-- Revisit with CONCURRENTLY if academy.enrolments ever holds millions of rows.

CREATE INDEX "enrolments_course_id_created_at_id_idx" ON "academy"."enrolments"("course_id", "created_at" DESC, "id" DESC);

CREATE INDEX "publish_runs_succeeded_finished_at_idx" ON "academy"."publish_runs"("finished_at" DESC, "id" DESC) WHERE "status" = 'succeeded';
