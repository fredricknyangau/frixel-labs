-- ADR-0022 slice C: ordering indexes for the admin feedback and portfolio lists (newest first, keyset).
-- Additive and forward-only; matches the @@index entries in the schema. No existing object is altered.
-- EXPLAIN (ANALYZE, BUFFERS) on 100,000 synthetic feedback rows and 50,000 portfolios, rolled back:
--   feedback status = 'new' already used pilot_feedback_status_created_at_id_idx (Index Only Scan, 0.1 ms).
--   feedback status = 'all': Parallel Seq Scan + top-N sort, 1,227 buffers, 22 ms -> Index Scan on (created_at DESC, id DESC).
--   portfolios (public/hidden filter): Seq Scan + top-N sort, 625 buffers -> Index Scan on (created_at DESC, id DESC) filtered.
-- CREATE INDEX takes a SHARE lock (writes wait while it builds); both tables are tiny at pilot size.

CREATE INDEX "pilot_feedback_created_at_id_idx" ON "academy"."pilot_feedback"("created_at" DESC, "id" DESC);

CREATE INDEX "portfolios_created_at_id_idx" ON "academy"."portfolios"("created_at" DESC, "id" DESC);
