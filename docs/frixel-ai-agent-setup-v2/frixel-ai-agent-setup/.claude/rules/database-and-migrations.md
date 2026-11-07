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
- Prefer explicit SQL and asyncpg where that is the established backend pattern.
- Parameterize all values. Allowlist dynamic identifiers; SQL parameters cannot safely substitute identifiers.
- Use constraints to enforce durable invariants where appropriate.
- Consider transaction boundaries, concurrency, idempotency, lock duration, and rollback behavior.
- Never rewrite an applied/shared migration. Add a forward migration.
- Never run destructive DDL, truncate, delete, or production migration commands without explicit approval.
- For performance work, inspect query plans in a safe environment and report the actual evidence.
