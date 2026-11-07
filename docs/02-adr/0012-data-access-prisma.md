# ADR-0012: Data Access: Prisma ORM with SQL-first Migrations

**Status:** Accepted (decided by Fred 2026-11-06; implementation by agent, pending review)
**Date:** 2026-11-06
**Amends:** [ADR-0005](0005-postgresql-system-of-record.md) (data-access guidance only)

## Context

[ADR-0005](0005-postgresql-system-of-record.md) made PostgreSQL the system of record and, citing ADR-0004, specified explicit SQL through `asyncpg`; ADR-0004 rejected an ORM as the default. With [ADR-0011](0011-backend-framework-nestjs.md) the backend is NestJS, and Fred decided to use **Prisma** (learning goal, TypeScript types generated from the schema).

PostgreSQL is **unchanged** as the authoritative system of record. Only the access technology changes.

### Trade-offs accepted

- An ORM-style client hides SQL by default; ADR-0004 valued SQL visibility. We keep visibility by reviewing generated migration SQL and by using raw SQL where correctness depends on it.
- Prisma cannot express everything we need (CHECK constraints, partial unique indexes, `citext`, row locks). Those need hand-written SQL, so the codebase will deliberately contain both.

## Decision

Use **Prisma ORM** (installed version: **7.10.1** at the time of writing; follow the installed version's docs) with **SQL-first migrations**.

### Installed-version facts that shape the setup (verified 2026-11-06)

- Prisma 7 uses `prisma.config.ts` for the schema location and datasource URL, the `prisma-client` generator (explicit `output`), and a **driver adapter** (`@prisma/adapter-pg`) at runtime. Environment files are not loaded automatically by the CLI; the project loads configuration explicitly.
- **Multi-file schema** and **multiSchema** (`schemas = [...]` on the datasource, `@@schema(...)` on models) validate on 7.10.1 with no preview feature flags, so they are stable in this version.

### Schema organisation

One Prisma schema directory (`apps/api/prisma/schema/`) split by domain: `base.prisma` (generator, datasource), `identity.prisma`, `academy.prisma`. Because multiSchema is stable in the installed version, **each domain maps to its own Postgres schema: `identity` and `academy`**, matching Option B in `docs/01-architecture/08-data-architecture.md` §8. This makes ownership visible in the database itself. Cross-schema foreign keys are allowed only from Academy to a stable Identity key (`identity.User.id`), and Academy code may not read Identity models (enforced in application code by the module boundary, see ADR-0011).

### Migration rules

1. **Prisma Migrate generates migrations; every migration is reviewed SQL.** Create with `prisma migrate dev --create-only`, read the SQL, then apply.
2. **Hand-edit** migrations for what Prisma cannot express: `CHECK` constraints, partial unique indexes, extensions (`citext`), and any data backfills. Edits happen *before* the migration is first applied anywhere shared.
3. **Forward-only once applied.** Never edit an applied migration; add a new one. Outside local development use `prisma migrate deploy`. Never run `migrate reset` against a shared database. No destructive DDL without explicit approval.
4. CI/test setup applies migrations to an empty database and runs `prisma migrate diff` to prove the migrations and `schema.prisma` do not drift.

### Raw SQL

Prisma is the default. Use raw SQL **only through parameterised APIs**: `prisma.$queryRaw` / `$executeRaw` tagged templates, or TypedSQL. **`$queryRawUnsafe` / `$executeRawUnsafe` and string interpolation of values are forbidden.** Raw SQL is justified for: row locks (`SELECT ... FOR UPDATE` inside an interactive transaction), constraints and indexes in migrations, and queries Prisma cannot express correctly. Each use gets a comment saying why.

### Transactions

Multi-write operations use interactive `prisma.$transaction(async (tx) => { ... })`. Rows that concurrent requests can race on are locked inside the transaction with parameterised `FOR UPDATE`. Repositories accept a transaction client so the service owns the boundary (consistent with ADR-0004: transactions at the use-case boundary).

## Alternatives Considered

### Alternative 1: Keep asyncpg-style explicit SQL (ADR-0004/0005)

Rejected for this pilot: does not match the TypeScript backend or the learning goal, and loses generated types.

### Alternative 2: Another TypeScript query layer (Kysely, Drizzle, TypeORM)

Advantages: closer to SQL (Kysely/Drizzle). Disadvantages: Fred specifically chose Prisma to learn it; no strong technical case against it for this scope.

### Alternative 3: Prisma with `db push` and no migration history

Rejected: no reviewable, forward-only history; violates the repository's migration-safety rules.

## Consequences

### Positive

- Generated, type-safe client; schema as readable documentation.
- Migrations remain reviewable SQL and can contain real Postgres features.
- Domain schemas make ownership visible in Postgres.

### Negative

- Two ways to talk to the database (client and raw SQL) to keep consistent.
- Prisma major-version changes have altered generator, config and adapter conventions; upgrades need care.
- Some N+1 or over-fetching risk if relation loading is careless.

### Neutral / Trade-offs

- The "no ORM without an explicit decision" rule in `AGENTS.md` is satisfied by this ADR and replaced by the rules above.

## Architectural Impact

Data, backend infrastructure layer, developer workflow (migrations, Studio), test setup.

## Related Architecture

- `../01-architecture/08-data-architecture.md` (partially superseded)
- `../01-architecture/06-backend-architecture.md` (partially superseded)

## Related ADRs

- ADR-0004 (superseded), ADR-0005, ADR-0011

## Review Conditions

Reconsider if: Prisma blocks a required PostgreSQL capability even with raw SQL; a query-plan problem cannot be fixed within the client; upgrade cost across Prisma majors proves excessive; or raw SQL grows to dominate a module (then a thinner SQL layer may fit better).
