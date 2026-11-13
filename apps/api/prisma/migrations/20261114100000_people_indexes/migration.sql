-- ADR-0022 slice D: indexes for the admin People list and the per-person invite lookup. Additive and forward-only;
-- they match the @@index entries in identity.prisma. No existing object is altered.
-- EXPLAIN (ANALYZE, BUFFERS) on 100,000 synthetic accounts, each with a role and an invite, rolled back:
--   unfiltered People page: Parallel Seq Scan + top-N sort, ~21 ms          -> Index Only Scan on (created_at DESC, id DESC), 0.08 ms
--   role + status filter:   Seq Scan on user_roles + sort, ~13 ms            -> Index Only Scan on (role, user_id), 0.19 ms
--   invites for one person (email OR used_by_user_id): Seq Scan, ~131 ms     -> BitmapOr of the two indexes, 0.77 ms
--   prefix search already used the lower() prefix indexes (1.2 ms) and is unchanged.
-- CREATE INDEX takes a SHARE lock (writes to the table wait while it builds); these tables are tiny at pilot size.
-- Revisit with CONCURRENTLY if identity.users ever holds millions of rows.

CREATE INDEX "users_created_at_id_idx" ON "identity"."users"("created_at" DESC, "id" DESC);

CREATE INDEX "user_roles_role_user_id_idx" ON "identity"."user_roles"("role", "user_id");

CREATE INDEX "invites_used_by_user_id_idx" ON "identity"."invites"("used_by_user_id");
