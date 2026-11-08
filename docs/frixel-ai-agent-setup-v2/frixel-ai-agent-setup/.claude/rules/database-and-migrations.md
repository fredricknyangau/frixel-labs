---
paths:
  - "apps/api/**/*"
  - "apps/backend/**/*"
  - "services/**/*"
  - "infra/**/*"
  - "**/*migration*"
  - "**/*migrations*"
  - "**/*.sql"
---

# Database and migration rules

- Inspect current schema, SQL conventions, migration tooling, and module ownership before proposing changes.
- PostgreSQL is the approved primary system of record.
- Prisma is the default data access (ADR-0012). Use hand-written SQL, through parameterised APIs only, for CHECK constraints, partial unique indexes, citext, and row locks (`SELECT ... FOR UPDATE`).
- Parameterize all values. Allowlist dynamic identifiers; SQL parameters cannot safely substitute identifiers.
- Use constraints to enforce durable invariants where appropriate.
- Consider transaction boundaries, concurrency, idempotency, lock duration, and rollback behavior.
- Never rewrite an applied/shared migration. Add a forward migration. Create migrations with `prisma migrate dev --create-only`, review and hand-edit the SQL before first applying it, and use `prisma migrate deploy` outside local development. Never run `prisma migrate reset` against a shared database.
- Never run destructive DDL, truncate, delete, or production migration commands without explicit approval.
- For performance work, inspect query plans in a safe environment and report the actual evidence.
