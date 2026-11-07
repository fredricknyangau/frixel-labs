---
name: database-change
description: Design and implement a PostgreSQL schema or SQL change using Frixel Labs migration and data-integrity rules. Use for schema, index, query, or migration work.
---

# Database change procedure

1. Inspect current schema, migrations, SQL access patterns, and owning module.
2. Identify invariants, expected cardinality, query patterns, data volume, concurrency, and compatibility requirements.
3. Propose forward-only SQL migration and rollback/mitigation strategy.
4. Parameterize values; allowlist dynamic identifiers.
5. Consider constraints, indexes, transaction boundaries, lock impact, and idempotency.
6. Add tests for constraints and application behavior.
7. Verify migration syntax and query plans in a safe non-production environment.
8. Never run against production, rewrite applied history, or perform destructive data changes without explicit approval.
