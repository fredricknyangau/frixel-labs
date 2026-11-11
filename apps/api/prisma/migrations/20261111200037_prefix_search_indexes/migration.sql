-- Admin v2 B3/B4: case-insensitive PREFIX search on learner and applicant name/email (GET /admin/search and the
-- access-request `search` filter). Queries use `lower(col) LIKE 'prefix%'`; `text_pattern_ops` lets a btree serve that
-- regardless of collation. citext emails are cast to text so the expression matches the query exactly.
-- EXPLAIN (ANALYZE, BUFFERS) on 50,000 synthetic rows per table (rolled back), prefix 'chao 1':
--   academy.access_requests: Seq Scan, 1250 buffers, 93 ms  ->  BitmapOr of the two indexes, ~345 buffers, 1.5 ms
--   identity.users (learners): Parallel Seq Scan, 2106 buffers, 84 ms  ->  BitmapOr, ~735 buffers, 13 ms
-- Expression indexes cannot be expressed in schema.prisma, so this migration is hand-written (ADR-0012). Additive and
-- forward-only. CREATE INDEX takes a SHARE lock (writes to these two tables wait while it builds); at pilot size that
-- is milliseconds. Revisit with CONCURRENTLY if either table ever holds millions of rows.

CREATE INDEX "users_email_prefix_idx" ON "identity"."users" (lower("email"::text) text_pattern_ops);
CREATE INDEX "users_display_name_prefix_idx" ON "identity"."users" (lower("display_name") text_pattern_ops);
CREATE INDEX "access_requests_email_prefix_idx" ON "academy"."access_requests" (lower("email"::text) text_pattern_ops);
CREATE INDEX "access_requests_name_prefix_idx" ON "academy"."access_requests" (lower("name") text_pattern_ops);
