# Frixel Labs - Data Architecture

> **Partially superseded by [ADR-0011](../02-adr/0011-backend-framework-nestjs.md) / [ADR-0012](../02-adr/0012-data-access-prisma.md) (2026-11-06).**
> The backend is now NestJS + Prisma + PostgreSQL. The body below is retained for its architecture principles (module boundaries, layering, transactions, constraints) but its FastAPI / asyncpg specifics no longer apply. Read the mapping first.
>
> | Was (this document) | Now |
> |---|---|
> | FastAPI | NestJS (controllers = transport) |
> | Pydantic v2 schemas | DTO classes + `ValidationPipe` (`class-validator`), Zod for env and content |
> | Routers / dependencies | Controllers / guards / pipes |
> | Application services | Nest `@Injectable()` services |
> | Domain layer | Plain TypeScript, no Nest or Prisma imports |
> | Repositories over asyncpg + explicit SQL | Repositories over Prisma; raw SQL only via `$queryRaw`/`$executeRaw` (parameterised) |
> | asyncpg transactions | `prisma.$transaction(async (tx) => ...)` + `SELECT ... FOR UPDATE` where needed |
> | Hand-written migration files | Prisma Migrate, `--create-only`, reviewed and hand-edited SQL, forward-only |
> | Schema option A/B (data doc §8) | Option B chosen: Postgres schemas `identity` and `academy` (multiSchema) |
> | Redis where justified | Unchanged: not used in v1 |


**Document:** `docs/01-architecture/08-data-architecture.md`
**Status:** Proposed / Canonical Architecture
**Version:** 1.0
**Last Updated:** September 2026
**Owner:** Frixel Labs Engineering
**Scope:** Application data, persistence, data ownership, and lifecycle

---

## 1. Purpose

This document defines the data architecture for Frixel Labs.

It establishes:

* the system-of-record strategy;
* data ownership boundaries;
* PostgreSQL architecture;
* domain data modeling principles;
* schema organization;
* tenant isolation;
* migrations;
* transactions;
* identifiers;
* auditability;
* data lifecycle;
* backups and recovery;
* content-data boundaries;
* caching;
* future product-data evolution.

The objective is to create a data foundation that is reliable enough for production systems while avoiding premature complexity.

---

# 2. Architectural Position

Frixel's primary transactional database is:

> **PostgreSQL**

PostgreSQL is the authoritative system of record for application and business data.

The backend accesses PostgreSQL through the FastAPI application layer.

The frontend never accesses PostgreSQL directly.

```text
Browser
   │
   ▼
Next.js
   │
   │ HTTPS
   ▼
FastAPI
   │
   ▼
Application / Domain
   │
   ▼
Repositories
   │
   ▼
PostgreSQL
```

Other data technologies may be introduced for specialized workloads, but they must not replace PostgreSQL as the default transactional datastore without an explicit architectural decision.

---

# 3. Data Architecture Principles

Frixel's data architecture follows these principles:

1. **PostgreSQL is the transactional source of truth.**
2. **Data has explicit ownership.**
3. **Business data belongs to domain modules.**
4. **Database constraints enforce invariants where appropriate.**
5. **Application logic enforces business workflows.**
6. **Transactions protect consistency.**
7. **Migrations are explicit and version-controlled.**
8. **Identifiers are stable and externally safe.**
9. **Sensitive data is minimized.**
10. **Auditability is designed rather than retrofitted.**
11. **Caches are never treated as authoritative data.**
12. **Editorial content is not automatically transactional data.**
13. **Data lifecycle and retention are deliberate.**
14. **Future scale must not dictate unnecessary complexity today.**

---

# 4. Data Domains

Frixel's data should be organized around business domains rather than one undifferentiated collection of tables.

Initial domains include:

```text
Frixel Data
│
├── Identity
│   ├── Users
│   ├── Sessions
│   └── Access
│
├── Organizations
│   ├── Organizations
│   ├── Memberships
│   └── Roles
│
├── Consultancy
│   ├── Leads
│   ├── Consultation Requests
│   └── Projects
│
├── Academy
│   ├── Programs
│   ├── Applications
│   ├── Learners
│   └── Enrollment
│
├── Content
│   ├── Articles
│   ├── Documentation
│   └── Marketing Content
│
└── Platform
    ├── Audit Events
    ├── Notifications
    └── System Configuration
```

Not every domain needs to exist in the initial implementation.

The architecture establishes ownership before implementation.

---

# 5. Current vs Future Data Domains

| Domain                            | Status    |
| --------------------------------- | --------- |
| Public marketing content          | Current   |
| Consultation inquiries            | Current   |
| Academy applications              | Current   |
| Documentation metadata/content    | Current   |
| User identity                     | Near-term |
| Organizations                     | Near-term |
| Customer portal data              | Future    |
| Developer accounts                | Future    |
| Product-specific data             | Future    |
| Infrastructure product data       | Future    |
| Cross-product analytics warehouse | Future    |

This distinction prevents speculative product requirements from contaminating the initial database design.

---

# 6. PostgreSQL as System of Record

PostgreSQL is the authoritative source for:

* user accounts;
* organizations;
* memberships;
* consultation records;
* Academy applications;
* enrollment records;
* transactional workflows;
* product data;
* audit records;
* other operational business data.

Redis, browser storage, queues, search indexes, and analytics systems may contain derived representations.

They must not silently become the source of truth.

---

# 7. Database Architecture

The initial architecture uses a **single PostgreSQL deployment** for the modular monolith.

Conceptually:

```text
PostgreSQL
│
├── Identity Data
├── Organization Data
├── Consultancy Data
├── Academy Data
├── Platform Data
└── Future Product Data
```

This is preferable to operating multiple database servers for each module at the current scale.

Logical separation is achieved through:

* domain ownership;
* table naming;
* repository boundaries;
* module boundaries;
* authorization;
* migration discipline.

Database infrastructure can later be separated when operational requirements justify it.

---

# 8. Schema Strategy

The preferred initial approach is a PostgreSQL database with clear domain-oriented ownership.

Two strategies are possible:

### Option A - Shared schema

```text
public.users
public.organizations
public.consultation_requests
public.academy_applications
```

### Option B - Domain schemas

```text
identity.users
identity.sessions

academy.applications

consultancy.leads

platform.audit_events
```

Frixel should prefer **domain schemas when they materially improve ownership and boundaries**, but should not introduce them merely for cosmetic organization.

The chosen strategy must remain consistent across the application.

---

# 9. Data Ownership

Every persistent entity must have an owning domain.

For example:

```text
AcademyApplication
    Owner: Academy

ConsultationRequest
    Owner: Consultancy

User
    Owner: Identity

Organization
    Owner: Organizations

AuditEvent
    Owner: Platform
```

Other domains may reference an entity but must not silently take ownership of its lifecycle.

This prevents duplicate representations of the same business concept.

---

# 10. Domain Boundaries

A module should interact with another domain through an explicit application-level contract where possible.

Avoid direct coupling such as:

```text
Academy
   ↓
Directly modifies
   ↓
Consultancy tables
```

Prefer:

```text
Academy
   │
   ▼
Application Service / Domain Event
   │
   ▼
Other Module
```

Database-level foreign keys may still exist where relationships are structurally required.

The distinction is:

> A foreign key establishes referential integrity; it does not establish application ownership.

---

# 11. Relational Modeling

Frixel should use relational modeling as the default.

Data should be normalized where normalization improves:

* integrity;
* consistency;
* maintainability;
* update safety.

Denormalization may be introduced where there is a demonstrated performance or reporting requirement.

Do not denormalize prematurely.

---

# 12. Primary Keys

Every persistent entity requires a stable primary identifier.

The identifier strategy must be consistent across the platform.

Preferred characteristics:

* globally unique;
* non-sequential when exposed externally;
* stable;
* suitable for distributed systems;
* easy to serialize.

UUID-based identifiers are an appropriate default.

Database-generated identifiers should not expose unnecessary internal sequencing to external users.

---

# 13. External Identifiers

Internal database identifiers and public resource identifiers may be different when there is a security, compatibility, or product requirement.

For public APIs, identifiers should not reveal:

* row counts;
* internal sequencing;
* infrastructure implementation;
* sensitive business information.

Example:

```text
Internal:
integer sequence

External:
opaque resource identifier
```

This decision should be applied consistently rather than selectively.

---

# 14. Timestamps

Persistent entities that require lifecycle tracking should normally include appropriate timestamps.

Common fields include:

```text
created_at
updated_at
```

Additional timestamps should be introduced when they represent meaningful business events.

Examples:

```text
submitted_at
approved_at
rejected_at
completed_at
deleted_at
```

Do not use `updated_at` as a substitute for meaningful domain events.

---

# 15. Time Handling

Frixel's backend should store timestamps in a consistent timezone-neutral representation.

UTC should be the canonical storage and API representation unless a specific domain requires otherwise.

User-facing applications may convert timestamps into the user's local timezone.

Business dates that are not timestamps must be modeled separately where necessary.

For example:

```text
2026-09-08
```

is not necessarily equivalent to:

```text
2026-09-08T00:00:00Z
```

This distinction matters for:

* Academy schedules;
* deadlines;
* billing periods;
* reporting;
* financial operations.

---

# 16. Database Constraints

The database should enforce invariants that must never be violated.

Appropriate constraints include:

* `NOT NULL`;
* `UNIQUE`;
* `CHECK`;
* foreign keys;
* appropriate indexes;
* primary keys.

Example conceptual invariant:

```text
One active membership
per user + organization
```

This may be enforced through a database uniqueness constraint where appropriate.

Application validation should complement-not replace-database constraints.

---

# 17. Transactions

Transactions are required whenever multiple related changes must succeed or fail together.

Example:

```text
Create Academy Application
        │
        ├── Create application
        ├── Create application metadata
        └── Record audit event
```

If these operations constitute one atomic business operation, they should execute within an appropriate transaction.

The transaction boundary belongs to the application use case rather than individual repository methods.

---

# 18. Transaction Ownership

A repository should not generally commit transactions independently of the application workflow.

Preferred conceptual flow:

```text
Request
  │
  ▼
Use Case
  │
  ├── Repository operation
  ├── Repository operation
  └── Domain operation
  │
  ▼
Transaction Commit
```

This allows the application layer to control the consistency boundary.

---

# 19. Concurrency

Concurrent modifications must be considered for stateful workflows.

Examples:

* Academy application review;
* customer account changes;
* inventory-like product systems;
* financial records;
* subscription state;
* future infrastructure resources.

Appropriate mechanisms may include:

* row-level locking;
* optimistic concurrency;
* unique constraints;
* state-transition checks;
* transactional updates.

Concurrency controls should be introduced according to the domain's actual consistency requirements.

---

# 20. State Machines

Entities with meaningful lifecycle states should model those states explicitly.

Example:

```text
Academy Application

draft
  │
  ▼
submitted
  │
  ├──► rejected
  │
  └──► accepted
          │
          ▼
       enrolled
```

Invalid state transitions must be rejected.

A database enum is not automatically the correct solution.

State transitions should be enforced through domain/application logic and supported by appropriate database constraints.

---

# 21. Soft Deletion

Soft deletion should not be the default for every table.

Use soft deletion when:

* legal retention requires it;
* auditability requires historical records;
* restoration is meaningful;
* business workflows depend on historical existence.

Otherwise, permanent deletion may be simpler and more appropriate.

Where soft deletion is used, the semantics must be explicit.

Example:

```text
deleted_at IS NULL
```

must not become an implicit requirement that developers can forget.

---

# 22. Auditability

Sensitive or consequential actions should be auditable.

Examples:

* administrative decisions;
* account permission changes;
* application approval/rejection;
* important configuration changes;
* security events;
* future financial operations.

Conceptual audit record:

```text
audit_event
├── id
├── actor_id
├── action
├── resource_type
├── resource_id
├── metadata
└── created_at
```

Audit records should be append-oriented.

They should not be treated as ordinary mutable application records.

---

# 23. Audit Data vs Application Logs

Audit records and logs serve different purposes.

### Application logs

Answer:

> What happened inside the system?

### Audit records

Answer:

> Who performed an important business or security action, on what resource, and when?

Do not use application logs as a substitute for business audit history.

---

# 24. Sensitive Data

Frixel should practice data minimization.

Only collect data necessary for:

* the business purpose;
* the user workflow;
* operational requirements;
* legal or contractual obligations.

Sensitive fields should receive additional consideration regarding:

* encryption;
* access control;
* logging;
* retention;
* redaction;
* backups;
* analytics.

Sensitive data must not appear casually in application logs.

---

# 25. Personally Identifiable Information

PII should be explicitly identified at the domain level.

Examples may include:

* names;
* email addresses;
* telephone numbers;
* identification-related information;
* addresses;
* uploaded documents.

PII handling must follow Frixel's security and compliance requirements.

Developers should avoid copying PII into unrelated tables merely for convenience.

---

# 26. Document and File Metadata

Uploaded documents should generally be represented by metadata rather than storing arbitrary binary content directly inside transactional tables.

Conceptually:

```text
Document
├── id
├── owner_id
├── filename
├── content_type
├── size
├── storage_key
├── checksum
└── created_at
```

The actual file may live in dedicated object storage.

PostgreSQL remains the authoritative source for the document's metadata and ownership.

---

# 27. Object Storage

Object storage should be used for:

* uploaded documents;
* images;
* large media;
* generated files;
* other binary assets.

The database should store references and metadata.

Example:

```text
PostgreSQL
    │
    └── storage_key
            │
            ▼
       Object Storage
```

This prevents large binary objects from unnecessarily increasing transactional database size.

---

# 28. Content Data Boundary

Frixel distinguishes between:

### Application data

Owned by the backend and PostgreSQL.

### Editorial content

Owned by the content platform.

Examples of editorial content:

* blog articles;
* documentation;
* marketing pages;
* Academy descriptions;
* case studies.

This allows Frixel to use a CMS or file-based content system without turning the application database into an editorial platform.

---

# 29. Content Synchronization

If content is consumed by the frontend from a CMS or content repository, the frontend may cache or statically generate the content.

The transactional backend does not need to mirror every editorial record.

If application workflows depend on content configuration, an explicit integration contract should be created.

Do not create silent synchronization between systems.

---

# 30. Redis

Redis is an optional supporting datastore.

Potential uses include:

* caching;
* rate limiting;
* temporary state;
* distributed locks where justified;
* background-job coordination;
* short-lived session-related data.

Redis must not become the primary source of business truth.

If Redis becomes unavailable, the application should degrade according to the importance of the specific feature.

---

# 31. Caching Strategy

Cache only data for which stale values are acceptable.

Good candidates:

* public content;
* expensive read-only computations;
* frequently requested reference data.

Poor candidates:

* authorization state;
* financial balances;
* critical transaction state;
* security-sensitive decisions.

Every cache should have:

* ownership;
* expiration strategy;
* invalidation strategy;
* fallback behavior.

---

# 32. Indexing

Indexes must be created according to query patterns.

Common candidates include:

* primary keys;
* foreign keys where appropriate;
* unique identifiers;
* frequently queried fields;
* timestamps used for ordering;
* status fields combined with common filters.

Indexes must not be created indiscriminately.

Every index has costs:

* storage;
* write overhead;
* maintenance;
* migration complexity.

Production query behavior should guide optimization.

---

# 33. Query Design

The backend uses explicit SQL through the repository/data-access layer.

Queries should be:

* readable;
* parameterized;
* bounded;
* reviewed;
* aligned with domain ownership.

Avoid:

* dynamic SQL assembled from untrusted input;
* unbounded result sets;
* hidden N+1 query patterns;
* unnecessary database round trips;
* selecting columns that are not needed.

Query performance should be measured using actual workload characteristics.

---

# 34. Pagination

Large collections must not be returned without explicit bounds.

API collection endpoints should support appropriate pagination.

Offset pagination may be sufficient for simpler administrative interfaces.

Cursor-based pagination should be considered where:

* datasets are large;
* ordering is stable;
* records change frequently;
* consistent traversal is important.

The pagination strategy should reflect the actual domain rather than a universal rule.

---

# 35. Database Migrations

Every database schema change must be represented by a version-controlled migration.

Migration tooling should support:

* forward migrations;
* reproducible environments;
* deployment automation;
* rollback strategy where practical;
* migration history.

No production database should depend on undocumented manual schema changes.

---

# 36. Migration Principles

Migrations must be:

* deterministic;
* reviewable;
* tested;
* backward-compatible where required;
* safe for production deployment.

For potentially destructive changes, use staged migrations.

Example:

```text
Release 1
  └── Add new column

Release 2
  └── Application begins writing new column

Release 3
  └── Application stops reading old column

Release 4
  └── Remove old column
```

This is preferred over combining incompatible changes into one deployment.

---

# 37. Zero-Downtime Migration Strategy

When production availability matters, schema changes must account for application versions running concurrently.

The migration strategy should therefore favor:

> **Expand → Migrate → Contract**

Conceptually:

```text
Expand
  ↓
Support old + new
  ↓
Migrate data
  ↓
Switch application
  ↓
Contract old structure
```

This becomes especially important when multiple application instances are deployed.

---

# 38. Seed Data

Seed data must be clearly distinguished from production data.

Appropriate seed data may include:

* development users;
* local Academy programs;
* test organizations;
* reference data.

Production initialization must be explicit and auditable.

Never rely on development seed scripts to populate critical production records accidentally.

---

# 39. Reference Data

Stable reference data may be managed separately from ordinary transactional records.

Examples:

* supported countries;
* currencies;
* application statuses;
* predefined categories;
* system roles.

Reference data should have clear ownership and migration/update procedures.

---

# 40. Backups

PostgreSQL production data must have automated backups.

Backup strategy should address:

* frequency;
* retention;
* encryption;
* storage isolation;
* restoration;
* disaster recovery.

A backup that has never been restored is not sufficient evidence of recoverability.

---

# 41. Disaster Recovery

Frixel must define recovery expectations for production systems.

At minimum, architecture documentation should eventually establish:

```text
RPO - acceptable data loss window

RTO - acceptable recovery time
```

The appropriate targets depend on the system.

A public marketing site and a future financial product should not necessarily have identical recovery requirements.

---

# 42. Data Retention

Data retention must be determined by:

* business purpose;
* operational requirements;
* contractual requirements;
* applicable law;
* security considerations.

Do not retain data indefinitely merely because storage is inexpensive.

Retention policies should distinguish:

```text
Active
   ↓
Archived
   ↓
Deleted / Anonymized
```

where appropriate.

---

# 43. Data Deletion

Deletion workflows should be explicit.

A deletion request may require coordinated handling across:

* PostgreSQL;
* object storage;
* caches;
* search indexes;
* analytics systems;
* backups where applicable.

Deleting the primary database row does not automatically mean all copies have disappeared.

Deletion semantics must therefore be documented.

---

# 44. Multi-Tenancy

Frixel's future customer and product architecture may require multi-tenancy.

The foundational model should support:

```text
User
  │
  ▼
Organization
  │
  ├── Membership
  ├── Roles
  └── Resources
```

Resources belonging to an organization should have explicit ownership.

Example:

```text
organization_id
```

should be present where organizational ownership is part of the domain model.

---

# 45. Tenant Isolation

Tenant isolation must be enforced at multiple levels:

1. application authorization;
2. repository/query boundaries;
3. database constraints where appropriate;
4. optional PostgreSQL Row-Level Security as defense in depth.

RLS must not become a substitute for application authorization.

The application must always explicitly establish the user's tenant context.

---

# 46. Current Multi-Tenancy Position

Frixel should establish the architectural foundation for organizations and memberships without forcing every current feature into a multi-tenant model.

The system should distinguish between:

### Platform-wide data

Examples:

* public content;
* global configuration;
* system reference data.

### Organization-owned data

Examples:

* future customer projects;
* customer documents;
* organization users;
* product resources.

### User-owned data

Examples:

* individual Academy applications;
* personal account settings.

Ownership must be explicit.

---

# 47. Data Events

Important domain events may be emitted when meaningful business changes occur.

Examples:

```text
ConsultationRequested
AcademyApplicationSubmitted
AcademyApplicationAccepted
UserRegistered
OrganizationCreated
DocumentUploaded
```

Events may support:

* notifications;
* audit workflows;
* asynchronous processing;
* analytics;
* future integrations.

Events should not be introduced merely to make the architecture appear distributed.

---

# 48. Event Persistence

Where reliable event publication is required, Frixel may introduce an outbox pattern.

Conceptually:

```text
Transaction
│
├── Update business data
└── Write outbox event
        │
        ▼
   Commit
        │
        ▼
 Event Publisher
        │
        ▼
 External System
```

This should be introduced when asynchronous integration requirements justify it.

It is not required for every internal domain operation.

---

# 49. Reporting and Analytics

Operational PostgreSQL should not automatically become Frixel's long-term analytics warehouse.

Initially, simple reporting may run against PostgreSQL where workload permits.

As data volume and analytical requirements grow, Frixel may introduce:

```text
Operational Database
        │
        ▼
Data Pipeline
        │
        ▼
Analytics Store / Warehouse
```

This is a future architecture concern.

Do not introduce a warehouse before there is an actual analytical workload.

---

# 50. Search

PostgreSQL search capabilities may be sufficient for early Frixel use cases.

A dedicated search engine may be introduced later if requirements include:

* large document collections;
* advanced full-text search;
* relevance ranking;
* faceting;
* autocomplete;
* complex indexing.

Search indexes must remain derived data.

PostgreSQL remains authoritative.

---

# 51. Data Access Architecture

The backend data path is:

```text
API Route
   │
   ▼
Application Use Case
   │
   ▼
Repository Interface
   │
   ▼
PostgreSQL Repository
   │
   ▼
asyncpg
   │
   ▼
PostgreSQL
```

This keeps database implementation details outside the application/domain layers.

---

# 52. Repository Responsibilities

Repositories are responsible for persistence concerns.

They should handle:

* SQL;
* mapping database records;
* persistence;
* retrieval;
* transaction participation.

They should not own:

* HTTP concerns;
* authentication policy;
* presentation logic;
* unrelated business workflows.

---

# 53. Database Connection Management

The backend should use a managed PostgreSQL connection pool.

The pool must be configured according to:

* application concurrency;
* PostgreSQL capacity;
* deployment size;
* workload;
* connection limits.

Connection pools must not be sized independently of database capacity.

---

# 54. Database Security

Production database access must be restricted.

Requirements include:

* private networking where practical;
* strong credentials;
* least-privilege database roles;
* encrypted connections where appropriate;
* restricted administrative access;
* secret management;
* monitoring.

Application credentials should not have unnecessary database privileges.

---

# 55. Environment Separation

Development, staging, and production must use separate database environments.

```text
Development
    │
    └── Development PostgreSQL

Staging
    │
    └── Staging PostgreSQL

Production
    │
    └── Production PostgreSQL
```

Production data must never be casually copied into development environments.

If production-like data is required for testing, it must be sanitized appropriately.

---

# 56. Data Testing

Database behavior must be tested at multiple levels.

### Unit level

Test deterministic business logic.

### Integration level

Test:

* SQL;
* repositories;
* constraints;
* transactions;
* migrations.

### End-to-end level

Test critical workflows across:

```text
API
 ↓
Application
 ↓
Database
```

Tests should use isolated test databases or equivalent controlled environments.

---

# 57. Migration Testing

Every significant migration should be tested against:

* an empty database;
* the previous production schema;
* representative existing data where practical.

The objective is to detect:

* failed migrations;
* data loss;
* incompatible constraints;
* unexpected performance regressions.

---

# 58. Data Integrity

Data integrity is a shared responsibility.

### Application layer

Responsible for:

* business rules;
* workflow validation;
* authorization;
* state transitions.

### Database

Responsible for:

* structural integrity;
* referential integrity;
* uniqueness;
* atomic persistence;
* supported invariants.

Neither layer should be expected to enforce everything alone.

---

# 59. Anti-Patterns

The following are prohibited unless explicitly justified.

### Database as application logic

Do not move ordinary business workflows into complex stored procedures without a documented reason.

### Unbounded queries

Do not retrieve entire production tables for ordinary API requests.

### Generic data tables

Avoid designs such as:

```text
entity
key
value
```

when strongly typed relational modeling is more appropriate.

### Database-per-feature

Do not create a database for every module.

### Premature warehouse

Do not introduce an analytics warehouse without an actual analytical requirement.

### Cache as source of truth

Never.

### Manual production schema changes

Never without an emergency procedure and subsequent migration reconciliation.

---

# 60. Data Architecture Evolution

The initial architecture intentionally supports growth without assuming that Frixel already operates at large scale.

Possible future evolution:

```text
Phase 1
Single PostgreSQL
     │
     ▼
Modular Monolith

Phase 2
PostgreSQL + Redis
     │
     ▼
Higher workload / caching

Phase 3
Read replicas / specialized workloads
     │
     ▼
Increased scale

Phase 4
Analytics / search infrastructure
     │
     ▼
Large-scale product ecosystem
```

Each transition requires evidence.

---

# 61. Service Extraction and Data

If a backend module is eventually extracted into a separate service, its data ownership must be reconsidered.

The preferred evolution is:

```text
Modular Monolith

Module A ─┐
Module B ─┼── PostgreSQL
Module C ─┘
```

toward, only when justified:

```text
Service A ── Database A

Service B ── Database B

Service C ── Database C
```

Service extraction must not simply duplicate access to shared tables.

The service that owns the data must own its lifecycle.

---

# 62. Data Ownership Matrix

| Data                  | Owner             | Current Storage                               |
| --------------------- | ----------------- | --------------------------------------------- |
| Users                 | Identity          | PostgreSQL                                    |
| Sessions              | Identity          | PostgreSQL / appropriate session store        |
| Organizations         | Organizations     | PostgreSQL                                    |
| Memberships           | Organizations     | PostgreSQL                                    |
| Consultation requests | Consultancy       | PostgreSQL                                    |
| Academy applications  | Academy           | PostgreSQL                                    |
| Academy content       | Content / Academy | CMS/content system                            |
| Blog articles         | Content           | CMS/file-based content                        |
| Documentation         | Content           | File-based/CMS                                |
| Uploaded files        | Owning domain     | Object storage + PostgreSQL metadata          |
| Audit events          | Platform          | PostgreSQL                                    |
| Cache entries         | Infrastructure    | Redis                                         |
| Analytics events      | Analytics         | Initially derived / future analytics platform |

---

# 63. Architectural Decision Records

The following decisions should have dedicated ADRs where implementation begins:

```text
ADR-001 - PostgreSQL as primary transactional datastore
ADR-002 - Database schema organization
ADR-003 - Identifier strategy
ADR-004 - Multi-tenancy model
ADR-005 - Object storage for uploaded files
ADR-006 - Redis usage
ADR-007 - Audit event architecture
ADR-008 - Content/application data separation
ADR-009 - Backup and disaster recovery strategy
ADR-010 - Analytics data architecture
```

These records should capture the decision, alternatives considered, rationale, consequences, and review conditions.

---

# 64. Review Triggers

This document must be reviewed when:

* authenticated accounts are introduced;
* organizations become production functionality;
* Academy enrollment becomes transactional;
* customer portals are launched;
* sensitive customer documents are stored;
* financial/product data is introduced;
* database scale materially increases;
* Redis becomes operationally critical;
* analytics requirements exceed PostgreSQL;
* search requirements exceed PostgreSQL capabilities;
* a service extraction is proposed.

---

# 65. Success Criteria

The data architecture is successful when:

* every important entity has a clear owner;
* PostgreSQL remains the authoritative transactional store;
* database changes are reproducible through migrations;
* transactions protect business invariants;
* sensitive data is controlled;
* production data can be recovered;
* application queries remain understandable;
* domains do not silently depend on each other's tables;
* future multi-tenancy can be introduced without redesigning everything;
* future products can own their data cleanly;
* data infrastructure remains proportional to actual system complexity.

---

# 66. Final Architectural Principle

Frixel's data architecture should be:

> **Relational by default, explicit about ownership, strict about integrity, conservative about infrastructure, and capable of evolving from a modular monolith into a multi-product platform without sacrificing correctness.**

PostgreSQL provides the foundation.

Domain ownership provides structure.

Transactions provide consistency.

Migrations provide reproducibility.

Auditability provides accountability.

And deliberate evolution prevents infrastructure complexity from arriving before the business requires it.

---
