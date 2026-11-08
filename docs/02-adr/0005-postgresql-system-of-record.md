# ADR-0005: PostgreSQL as System of Record

**Status:** Accepted; data-access guidance amended by [ADR-0012](0012-data-access-prisma.md) (2026-11-06)
**Date:** 2026-10-05

## Context

Frixel Labs requires a reliable persistence layer for the transactional data used by its engineering, consultancy, Academy, and future product capabilities.

The data architecture must provide:

* Strong transactional guarantees.
* Referential and data integrity.
* Clear ownership of business data.
* Reliable concurrency behavior.
* Explicit schema evolution.
* Predictable query performance.
* Backup and recovery capabilities.
* A clear distinction between authoritative data and derived or temporary data.

Frixel Labs' architecture is based on a modular monolith rather than a distributed collection of independently deployed services.

Introducing separate databases for individual modules at this stage would create additional operational and consistency complexity without a demonstrated requirement.

The system therefore needs one authoritative transactional data store while preserving logical ownership boundaries between domains.

## Decision

**PostgreSQL will be the authoritative system of record for Frixel Labs' transactional data.**

The initial architecture will use a PostgreSQL deployment shared by the application while maintaining logical ownership of data by domain.

The conceptual relationship is:

```text
                    Frixel Labs Applications
                              │
                              ▼
                    Application / Domain Layer
                              │
                              ▼
                    Repository / Data Access
                              │
                              ▼
                         PostgreSQL
                    Authoritative Data
```

PostgreSQL is responsible for the durable transactional state required for application correctness.

### Domain ownership

Sharing one PostgreSQL deployment does not mean that all application modules own all data.

Each domain is responsible for its own business data and rules.

Initial logical domains include:

* Identity
* Organizations
* Consultancy
* Academy
* Content
* Platform

The exact domain boundaries may evolve as the company develops.

Domain ownership must remain explicit even when multiple domains reside within the same PostgreSQL deployment.

### Database structure

Frixel Labs will initially use a single PostgreSQL deployment rather than a database-per-module architecture.

Logical separation may use database schemas where that provides meaningful value.

The decision between a shared schema and domain-specific schemas may therefore be made according to the requirements of the relevant domain, without turning schema separation into an architectural requirement for every module.

The important boundary is **data ownership**, not artificial physical separation.

### Relational modeling

Transactional data will be modeled using PostgreSQL's relational capabilities.

The architecture favors:

* Normalized relational models.
* Explicit relationships.
* Foreign-key constraints where appropriate.
* Unique constraints.
* Check constraints.
* Explicit indexes.
* Explicit state transitions.
* Appropriate transaction isolation.
* Database-enforced integrity for invariants that belong at the persistence boundary.

Application validation remains necessary, but database constraints must be used where they provide meaningful protection against invalid state.

### Data access

> Originally: "The backend will access PostgreSQL using explicit SQL through `asyncpg`, consistent with ADR-0004." Replaced on 2026-11-06 by [ADR-0012](0012-data-access-prisma.md).

The backend accesses PostgreSQL through Prisma, with SQL-first reviewed migrations and parameterised raw SQL (`$queryRaw`/`$executeRaw`/TypedSQL) where explicit SQL is needed. PostgreSQL remains the system of record; only the access technology changed.

The database layer should make query behavior visible and reviewable.

Database access must avoid:

* Unbounded queries.
* Unnecessary database round trips.
* Hidden persistence behavior.
* Arbitrary cross-domain data access.
* Treating the database as an unstructured key-value store.

## Transaction Boundaries

Transactions will be controlled at the application/use-case boundary.

A repository should not independently commit a transaction without the application context that defines the business operation.

Conceptually:

```text
Request
   │
   ▼
Use Case
   │
   ├── Operation A
   ├── Operation B
   └── Operation C
   │
   ▼
Commit / Rollback
```

This allows a complete business operation to succeed or fail atomically where required.

Transaction boundaries must be explicit and proportional to the business operation.

## Migrations

Database schema changes will be version-controlled and executed through the migration system.

Schema changes must not depend on undocumented manual production modifications.

Migration practices should support safe evolution, including expand-and-contract techniques when a change requires compatibility across application versions.

The database schema is therefore treated as part of the application's versioned architecture.

## Identifiers and Timestamps

Application-facing identifiers should use opaque identifiers rather than exposing implementation-dependent sequential identifiers where appropriate.

Transactional timestamps will use UTC.

The distinction between:

* date,
* local time,
* timestamp without timezone,
* timestamp with timezone,

must be deliberate based on the business meaning of the value.

## Concurrency and Consistency

PostgreSQL transactions and locking mechanisms will be used where required to maintain correctness under concurrent operations.

Application code must not assume that a read followed by a write is automatically safe under concurrent access.

Where business rules require it, the architecture may use:

* Row-level locking.
* Unique constraints.
* Optimistic concurrency controls.
* Appropriate transaction isolation.
* Atomic SQL operations.

The specific mechanism should be selected according to the consistency requirement rather than applied universally.

## Redis and Caching

Redis is not an authoritative transactional data store.

It may be used for supporting capabilities such as:

* Caching.
* Rate limiting.
* Short-lived state.
* Background-job infrastructure.
* Other explicitly justified coordination mechanisms.

Application correctness must not depend on cached data being the only copy of authoritative state.

If Redis becomes unavailable, the application should degrade according to the requirements of the affected capability rather than treating Redis as the primary database.

## Object Storage

Binary objects such as uploaded documents, images, and other large files should generally be stored in object storage rather than directly inside PostgreSQL.

PostgreSQL should store the metadata necessary to manage those objects.

The conceptual model is:

```text
PostgreSQL
    │
    └── File metadata
            │
            ▼
      Object Storage
            │
            └── Binary content
```

PostgreSQL remains authoritative for the application's ownership and metadata surrounding the object.

## Derived Data

Search indexes, caches, analytics datasets, materialized views, and other derived representations are not authoritative sources of transactional truth.

They may be rebuilt or synchronized from authoritative data where the architecture supports such behavior.

This establishes a clear hierarchy:

```text
                    PostgreSQL
                  Source of Truth
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
       Cache          Search         Analytics
      Derived         Derived          Derived
```

## Backups and Recovery

PostgreSQL data must be protected through an appropriate backup and recovery strategy.

The production environment should support:

* Automated backups.
* Appropriate retention.
* Recovery procedures.
* Restore testing.
* Defined recovery objectives.
* Protection against accidental deletion and infrastructure failure.

Backups are not considered complete merely because they are being created. Restoration must be periodically verified.

## Security

Database access will follow least-privilege principles.

Applications should use dedicated database roles appropriate to their responsibilities.

Production database credentials must not be embedded in source code or committed to the repository.

The database should not be directly exposed to the public internet unless there is an explicit, reviewed requirement.

Sensitive data should be minimized and protected according to its classification.

## Multi-Tenancy

Future multi-tenant applications will initially follow an application-level tenant ownership model.

The conceptual model is:

```text
User
  │
  ▼
Organization
  │
  ▼
Membership / Role
  │
  ▼
Organization-owned Data
```

Application authorization remains the primary tenant-isolation mechanism.

PostgreSQL Row-Level Security may be introduced as an additional defense-in-depth mechanism where the risk and architecture justify it.

RLS is therefore not required universally from the beginning.

## Alternatives Considered

### 1. Database per module

Rejected as the initial strategy.

Separate databases would introduce additional:

* Connection management.
* Backup and recovery boundaries.
* Migration processes.
* Operational complexity.
* Cross-domain consistency challenges.

Logical ownership within a shared PostgreSQL deployment provides sufficient separation at the current stage.

### 2. Database per service

Rejected because Frixel Labs is not initially using independently deployed microservices.

Introducing database-per-service boundaries before service boundaries exist would add complexity without corresponding architectural value.

### 3. Redis as the primary data store

Rejected.

Redis is appropriate for supporting workloads but does not replace PostgreSQL as the authoritative relational transactional system.

### 4. Document database as the primary system of record

Rejected as the default.

Frixel Labs' current architecture requires strong relational integrity, transactions, explicit relationships, and structured business data.

PostgreSQL provides these capabilities while also supporting flexible data types and advanced features when required.

### 5. Multiple specialized databases from the beginning

Rejected.

Introducing separate databases for search, analytics, transactional state, caching, and other workloads before those requirements exist would increase operational complexity.

Specialized data systems may be introduced later when demonstrated requirements justify them.

## Consequences

### Positive

* Strong transactional guarantees.
* Mature relational integrity.
* Clear authoritative data source.
* Simplified backup and recovery.
* Straightforward local development.
* Strong PostgreSQL ecosystem.
* Predictable, reviewable query behavior (generated SQL is reviewed; raw SQL where correctness depends on it).
* Easier cross-domain transactional operations where genuinely required.
* Clear distinction between authoritative and derived data.
* Simple initial operational model.

### Negative

* A shared PostgreSQL deployment can become a scaling or isolation constraint at sufficiently large scale.
* Domain boundaries must be actively maintained.
* Cross-domain relationships require careful ownership rules.
* Some workloads may eventually require specialized data systems.
* Database availability becomes an important platform dependency.

### Neutral

Using PostgreSQL as the system of record does not prevent Frixel Labs from introducing additional data technologies later.

Additional systems must have a clearly defined role and must not silently become competing sources of truth.

## Architectural Impact

This decision establishes PostgreSQL as the authoritative transactional persistence layer for Frixel Labs.

It directly affects:

* Data modeling.
* Backend repositories.
* Transactions.
* Migrations.
* Domain ownership.
* Caching.
* File storage.
* Analytics.
* Search.
* Backups.
* Disaster recovery.
* Multi-tenancy.
* Security.

Any future system that stores application data must have an explicitly defined relationship with PostgreSQL.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/06-backend-architecture.md`
* `docs/01-architecture/08-data-architecture.md`
* `docs/01-architecture/09-infrastructure-architecture.md`
* `docs/01-architecture/10-security-architecture.md`

## Related ADRs

* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0006: Authentication and Authorization Model
* ADR-0008: Event Architecture
* ADR-0010: Infrastructure Strategy

## Review Conditions

This decision should be reconsidered if:

* PostgreSQL becomes a material scalability constraint.
* A workload requires a fundamentally different persistence model.
* Independent service boundaries require independent data ownership.
* Search or analytics requirements justify dedicated data infrastructure.
* Regulatory or organizational requirements require stronger data isolation.
* A specialized database provides a substantial and demonstrated architectural benefit.

Any new authoritative data store must be introduced through an explicit architectural decision.

## Decision Summary

Frixel Labs will use **PostgreSQL as the authoritative system of record for transactional data**.

The initial architecture favors one PostgreSQL deployment with explicit domain ownership rather than database-per-module or database-per-service separation.

Redis, object storage, caches, search systems, analytics systems, and other infrastructure may support the platform, but they must have clearly defined roles and must not silently replace PostgreSQL as the authoritative transactional source.

> **One authoritative transactional source, explicit domain ownership, and specialized data systems only when the requirement is real.**
