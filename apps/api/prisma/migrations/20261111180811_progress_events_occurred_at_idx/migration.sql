-- Admin v2 B2: the home tiles and funnel filter lesson progress by time alone (7/14/30-day windows), which the
-- existing (user_id, lesson_id, occurred_at) index cannot serve. EXPLAIN (ANALYZE, BUFFERS) on 300k synthetic
-- rows over 90 days: Parallel Seq Scan, 5283 buffers, 99 ms -> Bitmap Index Scan, 974 buffers, 53 ms.
-- Additive and forward-only. CREATE INDEX takes a SHARE lock (writes to progress_events wait while it builds);
-- at pilot size that is milliseconds. Revisit with CONCURRENTLY if this table ever holds millions of rows.

-- CreateIndex
CREATE INDEX "progress_events_occurred_at_idx" ON "academy"."progress_events"("occurred_at");
