# Frixel Labs - Backend Architecture

**Document ID:** FRX-ARCH-006
**Version:** 2.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Frixel Platform API
**Primary Technology:** TypeScript + NestJS + Prisma + PostgreSQL
**Architecture:** Modular Monolith
**Last Updated:** November 2026 (stack updated per [ADR-0011](../02-adr/0011-backend-framework-nestjs.md) and [ADR-0012](../02-adr/0012-data-access-prisma.md))

---

# 1. Purpose

This document defines the technical architecture of the Frixel Labs backend.

The backend is the primary application platform supporting Frixel's:

* engineering operations
* consulting workflows
* Academy
* customer experiences
* developer experiences
* content systems
* identity
* communications
* future products

The backend is implemented as a **NestJS (TypeScript) modular monolith backed by PostgreSQL through Prisma**, in `apps/api` (package `@frixel/api`).

The purpose of this document is to establish implementation boundaries before production features are developed.

---

# 2. Architectural Position

The backend sits behind the Frixel web application and provides application capabilities through explicit APIs.

```text
                         Internet
                            │
                            ▼
                     ┌──────────────┐
                     │   Next.js    │
                     │    Web       │
                     └──────┬───────┘
                            │
                          HTTPS
                            │
                            ▼
                     ┌──────────────┐
                     │   NestJS     │
                     │     API      │
                     │              │
                     │   Modular    │
                     │   Monolith   │
                     └──────┬───────┘
                            │
            ┌───────────────┼────────────────┐
            │               │                │
            ▼               ▼                ▼
       PostgreSQL         Redis       External Providers
```

The architecture defines NestJS as the primary backend, PostgreSQL as the system of record, and Redis as optional infrastructure where justified (not used in v1).

---

# 3. Technology Decisions

| Concern                  | Decision                                                        |
| ------------------------ | --------------------------------------------------------------- |
| Language                 | TypeScript (strict, ESM), Node.js 24                            |
| API framework            | NestJS ([ADR-0011](../02-adr/0011-backend-framework-nestjs.md)) |
| Database                 | PostgreSQL                                                      |
| Data access              | Prisma ORM with the `@prisma/adapter-pg` driver adapter ([ADR-0012](../02-adr/0012-data-access-prisma.md)) |
| Raw SQL                  | Parameterised `$queryRaw` / `$executeRaw` / TypedSQL only       |
| Architecture             | Modular monolith                                                |
| Internal organization    | Feature/domain-oriented                                         |
| Architectural principles | Clean Architecture                                              |
| API style                | REST                                                            |
| Request validation       | DTO classes + `ValidationPipe` (`class-validator`)              |
| Config and content validation | Zod                                                        |
| Migrations               | Prisma Migrate, `--create-only`, reviewed SQL, forward-only     |
| Cache                    | Redis where justified (not used in v1)                          |
| Containerization         | Docker                                                          |
| Testing                  | Vitest (unit and e2e against a real Postgres test database)     |
| Logging                  | `nestjs-pino`                                                   |
| API documentation        | OpenAPI via `@nestjs/swagger`                                   |
| CI/CD                    | GitHub Actions                                                  |

The original website strategy named FastAPI and asyncpg. That decision was superseded on 2026-11-06 by ADR-0011 and ADR-0012: one language across web and API, and the maintainer's decision to build with NestJS and Prisma.

---

# 4. Backend Design Goals

The backend should optimize for:

1. Clear domain boundaries
2. Strong data ownership
3. Predictable request flow
4. Explicit dependencies
5. Testability
6. Operational visibility
7. Security
8. Database correctness
9. Maintainability
10. Future extraction

It should not optimize for architectural complexity.

---

# 5. Modular Monolith

The backend is deployed as one primary application while maintaining independent internal modules.

Conceptually:

```text
                    NestJS Application
                           │
       ┌───────────────────┼───────────────────┐
       │                   │                   │
   Identity             Academy            Consulting
       │                   │                   │
       ├───────────────────┼───────────────────┤
       │                   │                   │
    Projects            Content        Communications
                           │
                           ▼
                       Analytics
```

The architecture explicitly favors this model over premature microservices.

---

# 6. Backend Request Lifecycle

A normal HTTP request follows:

```text
Client
  │
  ▼
HTTP Server
  │
  ▼
Express middleware (helmet, cookie-parser, pino-http)
  │
  ▼
Controller route
  │
  ▼
Guards: authentication (SessionGuard), CSRF, authorization (RolesGuard)
  │
  ▼
ValidationPipe (DTO validation)
  │
  ▼
Application Use Case
  │
  ▼
Domain Logic
  │
  ▼
Repository / Infrastructure
  │
  ▼
PostgreSQL / External Provider
  │
  ▼
Application Result
  │
  ▼
Response DTO
  │
  ▼
HTTP Response (errors shaped by the global exception filter)
```

Each layer has a defined responsibility.

---

# 7. Application Structure

The current structure is:

```text
apps/api/
│
├── src/
│   ├── main.ts, app.module.ts, app.factory.ts   # bootstrap and composition root
│   ├── core/                                     # config (Zod env), Prisma, errors, CSRF, logging, health
│   ├── modules/
│   │   ├── identity/
│   │   └── academy/
│   └── cli/                                      # operator commands
│
├── prisma/
│   ├── schema/*.prisma                           # multi-file schema, one Postgres schema per domain
│   └── migrations/                               # reviewed, forward-only SQL
├── test/                                         # unit and e2e (Vitest)
├── prisma.config.ts
├── nest-cli.json
└── package.json
```

The exact implementation may grow, but the architectural boundaries must remain intact.

---

# 8. `core/`

`core/` contains cross-cutting application capabilities.

Examples:

```text
core/
├── config/
├── security/
├── errors/
├── logging/
├── database/
└── observability/
```

Core code must remain deliberately small.

It should not become a second shared business layer.

---

# 9. `modules/`

`modules/` contains business capabilities.

Conceptually:

```text
modules/
├── identity/        # implemented
├── academy/         # implemented
├── consulting/      # planned
├── projects/        # planned
├── content/         # planned
├── communications/  # planned
└── analytics/       # planned
```

Each module owns its business logic and data access boundaries. Other modules may import only what a module exports from its `index.ts`; an ESLint rule enforces this.

---

# 10. Module Internal Structure

A module should conceptually follow:

```text
module/
│
├── <name>.module.ts   # Nest module: wires providers, declares exports
├── index.ts           # the module's public interface for other modules
├── controllers/       # interface layer (transport)
├── dto/               # request/response DTOs (class-validator)
├── services/          # application layer (use cases, transactions)
├── domain/            # plain TypeScript rules, no Nest or Prisma imports
└── repositories/      # infrastructure: Prisma queries
```

For example, the Academy module today:

```text
academy/
├── academy.module.ts
├── index.ts
├── controllers/   catalogue, learn, study, capstone, portfolio, public
├── dto/           access-request, learn, study, capstone-v2, page-query
├── services/      catalogue, learner, assessment, capstone, publish, study/*
├── domain/        scoring, progress-rules, access-request, capstone, study
├── repositories/  catalogue, learner, publish
└── content/       content loader and Markdown renderer
```

The exact depth should be proportional to the module's complexity.

Small modules should not be forced into unnecessary layers.

---

# 11. Interface Layer

The interface layer handles transport concerns.

Responsibilities:

* NestJS controllers
* HTTP request handling
* request schemas
* response schemas
* authentication context
* HTTP status codes
* API-specific error mapping

It should not contain business workflows.

---

# 12. Controller Responsibilities

Controllers should be thin.

A controller should primarily:

```text
Receive Request
      ↓
Validate Input (DTO + ValidationPipe)
      ↓
Receive injected services
      ↓
Call Use Case
      ↓
Serialize Result
      ↓
Return Response
```

A controller should not become a service layer.

Avoid:

```text
learn.controller.ts
    ├── database queries
    ├── business rules
    ├── email sending
    ├── authorization logic
    └── external API calls
```

---

# 13. Request DTOs

Request DTOs (classes decorated with `class-validator`, checked by the global `ValidationPipe` with `whitelist` and `forbidNonWhitelisted`) define the external API contract.

They are responsible for:

* structural validation
* type validation
* input constraints
* serialization boundaries

They should not become the location for complex business rules.

For example:

```text
Request DTO
     ↓
"email must have valid format"
```

is appropriate.

But:

```text
Request DTO
     ↓
"organization may enroll in this course only when..."
```

belongs to application/domain logic.

---

# 14. Response DTOs

Response DTOs explicitly define what clients receive. Services map Prisma records to these shapes; Prisma model types never cross the HTTP boundary.

They protect internal models from being exposed accidentally.

Preferred:

```text
Database Model
      ↓
Domain/Application Result
      ↓
Response DTO
      ↓
API Response
```

Avoid returning Prisma records directly from controllers.

---

# 15. Application Layer

The application layer represents use cases.

Examples:

```text
RegisterUser
CreateOrganization
EnrollLearner
PublishCourse
RequestConsultation
CreateProject
PublishArticle
SubscribeNewsletter
```

A use case should describe an operation the system performs.

---

# 16. Commands and Queries

Where useful, application operations may be separated conceptually into:

```text
Commands
    ↓
Change state

Queries
    ↓
Read state
```

Example:

```text
EnrollLearner
```

is a command.

```text
GetCourse
```

is a query.

This distinction should improve clarity without forcing a full CQRS architecture.

---

# 17. No Premature CQRS

Frixel does not initially require:

* separate read databases
* command buses
* query buses
* event sourcing
* distributed CQRS

The command/query distinction is primarily an organizational tool.

A more advanced CQRS architecture may be introduced later if actual scale or domain complexity justifies it.

---

# 18. Domain Layer

The domain layer contains business behavior.

It defines:

* entities
* value objects
* business rules
* invariants
* domain services
* domain events

The domain should remain independent of NestJS, Prisma, and PostgreSQL: plain TypeScript classes and functions with no Nest decorators and no Prisma imports, unit-testable without a container.

---

# 19. Entities

Entities represent business objects with identity.

Potential examples include:

```text
User
Organization
Course
Enrollment
Consultation
Project
Article
Subscription
```

An entity should contain behavior when that behavior is naturally part of the entity's responsibility.

---

# 20. Value Objects

Value objects represent concepts whose identity comes from their value.

Potential examples:

```text
EmailAddress
Money
CourseSlug
ProjectStatus
OrganizationRole
```

They should be introduced when they improve correctness or expressiveness.

Not every primitive value requires a custom type.

---

# 21. Domain Invariants

Domain invariants represent rules that must remain true.

Examples:

```text
A published course must have required publishing metadata.

A project cannot transition to an invalid lifecycle state.

An organization membership must reference a valid organization.

A completed enrollment cannot silently return to an invalid state.
```

The exact rules will be defined by each domain.

---

# 22. Domain Services

Domain services are appropriate when a business rule:

* does not naturally belong to one entity
* involves multiple domain concepts
* remains independent of infrastructure

They should not become generic utility classes.

---

# 23. Infrastructure Layer

Infrastructure implements technical concerns.

Potential components include:

```text
infrastructure/
├── database/
├── cache/
├── email/
├── identity/
├── storage/
├── payments/
├── ai/
└── external/
```

Infrastructure adapters should implement interfaces expected by the application or domain.

---

# 24. PostgreSQL

PostgreSQL is the authoritative persistence layer.

It stores durable business state.

The architecture overview explicitly defines PostgreSQL as the primary system of record.

The backend must therefore treat database correctness as a first-class requirement.

---

# 25. Prisma

The backend accesses PostgreSQL through **Prisma ORM** (version 7, `prisma-client` generator) using the `@prisma/adapter-pg` driver adapter. See [ADR-0012](../02-adr/0012-data-access-prisma.md).

The rationale is:

* TypeScript types generated from the schema, shared by repositories and services
* one language across the web application and the API
* a multi-file schema that maps each domain to its own Postgres schema (`identity`, `academy`)
* migrations generated as reviewable SQL
* the maintainer's decision to learn and build with Prisma

Prisma does not replace knowing PostgreSQL. It cannot express CHECK constraints, partial unique indexes, `citext` or row locks, so those are written as hand-edited SQL in migrations or as parameterised raw queries.

Raw SQL rules:

* only `$queryRaw` / `$executeRaw` tagged templates or TypedSQL, which parameterise every value
* never `$queryRawUnsafe` / `$executeRawUnsafe`
* raw SQL lives in repositories, next to the Prisma queries for the same data

---

# 26. SQL Strategy

Frixel still treats SQL as something every backend engineer must understand, and drops to explicit SQL where correctness or performance depends on it.

Engineers should understand:

```text
SELECT
INSERT
UPDATE
DELETE
JOIN
GROUP BY
INDEXES
TRANSACTIONS
```

and must read the SQL Prisma generates for migrations and important queries. Prisma is a convenience, not a reason to stop reasoning about the database.

The database is part of the architecture, not merely a persistence implementation detail.

---

# 27. Repository Pattern

Repositories provide controlled persistence boundaries.

Conceptually:

```text
Application
     │
     ▼
Repository (@Injectable class)
     │
     ▼
Prisma Client (or parameterised $queryRaw)
     │
     ▼
@prisma/adapter-pg
     │
     ▼
PostgreSQL
```

Services never call `PrismaService` directly except to open a transaction; queries live in repositories.

The application should depend on the repository abstraction where doing so provides meaningful architectural value.

---

# 28. Repository Responsibilities

A repository should:

* retrieve domain data
* persist domain data
* execute domain-specific persistence operations
* manage database interaction details

It should not:

* send emails
* make unrelated HTTP calls
* implement API authorization
* contain unrelated business workflows

---

# 29. Avoid Generic Repositories

Avoid creating abstractions such as:

```text
GenericRepository<T>
```

simply to wrap every Prisma model behind the same CRUD methods.

Repositories should represent meaningful persistence operations.

For example:

```text
AcademyEnrollmentRepository
```

is more useful than an abstraction that attempts to generically persist every object in the application.

---

# 30. Database Transactions

Transactions should normally correspond to application use cases.

Conceptually:

```text
Begin
  │
  ├── Read required state
  ├── Validate
  ├── Apply business rules
  ├── Write state
  └── Commit
```

If any critical operation fails:

```text
Rollback
```

The application layer should define transaction boundaries. In practice that is an interactive transaction opened by the service, with the transaction client passed to each repository call:

```ts
await this.prisma.$transaction(async (tx) => {
  const row = await this.requests.lockById(tx, id); // SELECT ... FOR UPDATE via $queryRaw
  // validate and apply domain rules
  await this.requests.markDecided(tx, id, actorId);
});
```

---

# 31. Transaction Principle

The transaction should protect business invariants.

Do not create a transaction merely because several SQL statements happen to exist.

Ask:

> What must become true atomically?

That answer should determine the transaction boundary.

---

# 32. Cross-Module Transactions

Cross-module transactions are technically possible within the monolith.

They should be used only where atomicity is genuinely required.

Prefer:

```text
Module A
   ↓
Commit
   ↓
Event
   ↓
Module B
```

when eventual consistency is acceptable.

This preserves future extraction options.

---

# 33. Database Migrations

Database schema changes must use migrations.

The migration system should support:

* versioned changes
* forward migration
* rollback strategy where practical
* repeatable deployment
* CI validation

Schema changes must not be applied manually in production as an undocumented process.

Frixel uses **Prisma Migrate** in SQL-first mode:

1. Change the schema in `prisma/schema/*.prisma`.
2. Generate the migration without applying it: `npm run db:migrate:create -- --name <change>`.
3. Review the generated SQL and hand-add what Prisma cannot express (CHECK constraints, partial indexes, grants).
4. Apply locally with `prisma migrate dev`; everywhere else only `npm run db:migrate:deploy`.

Migrations are forward-only once shared or applied. Never run `prisma migrate reset` against a shared database.

---

# 34. Migration Rules

Every schema change should consider:

1. Existing production data
2. Backward compatibility
3. Deployment ordering
4. Rollback implications
5. Index creation cost
6. Locking behavior
7. Data migration requirements

Database migrations are production code.

---

# 35. Expand-and-Contract Changes

Potentially breaking schema changes should follow:

```text
Expand
  ↓
Deploy compatible application
  ↓
Migrate data
  ↓
Switch application behavior
  ↓
Contract
```

Avoid migrations that require application downtime unless explicitly accepted.

---

# 36. Redis

Redis is optional infrastructure.

Potential uses:

* caching
* rate limiting
* short-lived state
* background-job coordination
* distributed locks where justified

It must not become the authoritative source of business data.

---

# 37. Cache Failure

Redis failure must have an explicit behavior.

For example:

```text
Redis Available
    ↓
Cache Read
    ↓
Application
```

If unavailable:

```text
Redis Failure
    ↓
Log / Observe
    ↓
Fallback to PostgreSQL
```

where the feature permits fallback.

A cache outage should not automatically become a data outage.

---

# 38. External Provider Adapters

External providers should be isolated.

Example:

```text
Application
     │
     ▼
Payment Interface
     │
     ▼
Payment Adapter
     │
     ▼
Provider
```

The application should depend on the capability rather than vendor-specific implementation details.

---

# 39. Provider Failure

Every provider integration must define:

* timeout
* retry policy
* idempotency
* failure behavior
* logging
* alerting requirements
* reconciliation strategy where applicable

The system context explicitly requires dependency failures to be considered as architectural boundaries.

---

# 40. Authentication

Authentication is handled by the Identity capability.

The backend must establish the authenticated principal before protected business operations execute.

Conceptually:

```text
Request
   ↓
Credential Validation
   ↓
Authenticated Principal
   ↓
Application Use Case
```

Detailed authentication mechanisms belong in the security architecture.

---

# 41. Authorization

Authorization determines whether the authenticated principal may perform an operation.

Conceptually:

```text
Authenticated User
       ↓
Organization Context
       ↓
Role / Permission
       ↓
Resource Access
       ↓
Business Operation
```

Authorization must be enforced server-side.

---

# 42. Multi-Tenancy

The backend is designed to support organizations and tenant-aware resources.

Conceptually:

```text
User
 │
 ▼
Membership
 │
 ▼
Organization
 │
 ├── Projects
 ├── Engagements
 ├── Resources
 └── Other Tenant Data
```

Tenant context must be established explicitly.

The website strategy identifies users and organizations as the foundation of the multi-tenant platform.

---

# 43. Row-Level Security

The website strategy proposes PostgreSQL Row-Level Security for strict organizational data isolation.

For Frixel, RLS should be treated as a **defense-in-depth control**, not a replacement for application authorization.

Before enabling RLS broadly, the implementation must define:

* tenant context propagation
* database roles
* connection pooling behavior
* administrative access
* migration behavior
* background-job behavior
* testing strategy

The final RLS design should therefore be captured in the data/security architecture and an ADR before production adoption.

---

# 44. API Versioning

The API should use explicit versioning where compatibility requirements justify it.

Initial convention:

```text
/api/v1/
```

A version should represent a compatibility boundary, not every deployment.

Minor backward-compatible changes should not automatically require a new API version.

---

# 45. REST Principles

Frixel APIs should:

* model resources clearly
* use HTTP semantics correctly
* use predictable URLs
* use appropriate status codes
* return consistent schemas
* remain stateless at the HTTP layer
* expose capabilities rather than implementation details

The API should be designed for both the Frixel web application and future clients.

---

# 46. Pagination

Collection endpoints should use explicit pagination.

The initial standard should favor cursor-based pagination where:

* datasets are large
* records change frequently
* stable traversal matters

Offset pagination remains acceptable for small, administrative, or static datasets.

The choice should be documented at endpoint level where it materially affects consumers.

---

# 47. Filtering

Filtering should use explicit query parameters.

Conceptually:

```text
?status=published
?organization_id=...
?created_after=...
```

Filtering semantics must be documented.

Avoid arbitrary SQL-like query syntax exposed directly through the API.

---

# 48. Sorting

Sorting should be explicit and allow-listed.

Conceptually:

```text
?sort=created_at
?sort=-created_at
```

Clients should not be able to specify arbitrary database expressions.

---

# 49. API Error Contract

Errors should use a consistent structure.

Conceptually:

```text
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resource was not found.",
    "details": {}
  }
}
```

The exact schema should be finalized in the API architecture document.

Internal exception details must not leak into production responses.

---

# 50. Validation Errors

Validation failures should identify the affected input where appropriate.

For example:

```text
Invalid Request
    ↓
HTTP 422
    ↓
Structured Validation Details
```

The API should distinguish:

* malformed requests
* business-rule violations
* authentication failures
* authorization failures
* missing resources
* infrastructure failures

---

# 51. Error Classification

The backend should maintain a clear conceptual error taxonomy:

```text
Domain Error
Application Error
Validation Error
Authentication Error
Authorization Error
Not Found
Conflict
Infrastructure Error
External Provider Error
```

The interface layer translates these into appropriate HTTP responses.

---

# 52. Logging

Logs should be structured.

Important fields may include:

```text
timestamp
level
service
environment
request_id
trace_id
user_id
organization_id
operation
error_code
duration
```

Sensitive values must never be logged.

---

# 53. Correlation IDs

Requests should have a correlation/request identifier.

Conceptually:

```text
Client Request
     │
     ▼
Request ID
     │
     ├── API Log
     ├── Database Operation Context
     ├── Background Job
     └── External Provider Call
```

This makes production diagnosis significantly easier.

---

# 54. Metrics

The backend should expose operational metrics such as:

* request count
* request latency
* error rate
* database latency
* connection pool usage
* background-job failures
* cache hit/miss rate where relevant
* external-provider failures

Business metrics belong to the Analytics capability rather than being mixed indiscriminately with infrastructure metrics.

---

# 55. Health Checks

The backend should distinguish between:

```text
Liveness
Readiness
Dependency Health
```

A process being alive does not necessarily mean it is capable of serving traffic.

For example:

```text
Liveness
    → process is running

Readiness
    → application can serve traffic

Dependency Health
    → database / required dependencies available
```

---

# 56. Rate Limiting

Rate limiting should be applied based on risk and endpoint sensitivity.

Potential dimensions:

```text
IP
User
Organization
API Key
Endpoint
Authentication State
```

Redis may be used to support distributed rate limiting when multiple application instances are deployed.

---

# 57. Idempotency

Idempotency is required for operations where retries could cause harmful duplication.

Potential examples:

* payments
* webhook processing
* resource provisioning
* external API calls
* background jobs

The API should support idempotency keys where appropriate.

---

# 58. Webhooks

Webhook endpoints must assume:

```text
Duplicate delivery
Out-of-order delivery
Delayed delivery
Malformed delivery
Provider retries
```

Webhook processing should therefore include:

```text
Verify Signature
      ↓
Validate Payload
      ↓
Determine Event
      ↓
Check Idempotency
      ↓
Persist Event State
      ↓
Process
```

Webhook-specific architecture will be defined as external integrations are introduced.

---

# 59. Background Jobs

Long-running or retryable work should not block HTTP requests.

Potential jobs include:

```text
Email Delivery
Analytics Processing
Document Processing
External Synchronization
Notifications
Scheduled Maintenance
```

Conceptually:

```text
HTTP Request
     ↓
Persist State
     ↓
Enqueue Work
     ↓
Return Response
     ↓
Worker
     ↓
Process
```

The specific job infrastructure remains a future implementation decision unless requirements demand it.

---

# 60. Scheduling

Scheduled tasks may be used for:

* maintenance
* recurring notifications
* data synchronization
* cleanup
* reporting

Scheduled work must be idempotent and observable.

A scheduled task should not assume it will execute exactly once.

---

# 61. Testing Architecture

The backend testing strategy follows:

```text
             E2E Tests
                ▲
                │
        Integration Tests
                ▲
                │
            Unit Tests
```

Tests should be concentrated at the cheapest level capable of proving the behavior.

The test runner is **Vitest**: `npm test` for unit tests and `npm run test:e2e` for HTTP-level tests against a real PostgreSQL test database.

---

# 62. Unit Tests

Unit tests should protect:

* domain rules
* value objects
* pure application logic
* deterministic business behavior

They should not require PostgreSQL or external services unless the behavior genuinely belongs to an integration boundary.

---

# 63. Integration Tests

Integration tests should validate:

* PostgreSQL queries
* repositories
* migrations
* transaction behavior
* external adapter behavior
* Redis interactions where applicable

These tests should run against realistic dependencies rather than mocked database behavior wherever database correctness is the subject being tested.

---

# 64. API Tests

API tests should validate:

* routing
* validation
* authentication
* authorization
* response contracts
* error contracts
* integration with application services

They should test behavior from the HTTP boundary.

---

# 65. End-to-End Tests

E2E tests should validate critical user journeys.

Examples:

```text
Register
   ↓
Authenticate
   ↓
Perform Core Action
   ↓
Observe Expected Result
```

The number of E2E tests should remain controlled because they are slower and more operationally expensive.

---

# 66. Test Database Strategy

Integration tests should use isolated database environments.

Today the e2e suite runs against a dedicated local database whose name must end in `_test` (the suite refuses to run otherwise), applies migrations first and truncates tables between tests.

The preferred model is:

```text
Test Run
   ↓
Isolated PostgreSQL
   ↓
Run Migrations
   ↓
Execute Tests
   ↓
Destroy Environment
```

The test environment should resemble production behavior sufficiently to expose SQL and transaction issues.

---

# 67. Dependency Injection

The NestJS dependency-injection container is used for:

* application services
* repositories and the shared `PrismaService`
* infrastructure adapters
* guards, pipes, filters and interceptors

Authentication context reaches handlers through guards and a `@CurrentUser()` parameter decorator, not through ambient globals.

Dependency injection should remain explicit: each Nest module declares its providers and exports only what other modules may use. Avoid request-scoped providers unless they are needed; they are re-created per request and spread through the dependency graph.

Avoid hiding the entire application behind a global service locator, and avoid `@Global()` modules beyond core infrastructure.

---

# 68. Database Connection Pooling

The application should use PostgreSQL connection pooling.

Conceptually:

```text
NestJS process(es)
       │
       ▼
node-postgres Pool (inside @prisma/adapter-pg; max 10, idle timeout 60 s)
       │
       ▼
PostgreSQL (Neon in production)
```

The 60-second idle timeout closes connections well before Neon suspends an idle compute.

Pool sizing must account for:

* number of application workers
* database connection limits
* expected concurrency
* query duration
* other database clients

Connection pooling is an operational capacity decision, not merely a code configuration.

---

# 69. Connection Lifecycle

The database pool should be initialized as part of application startup and closed cleanly during shutdown (`PrismaService` connects in `onModuleInit` and disconnects in `onModuleDestroy`, with Nest shutdown hooks enabled).

Requests should borrow connections from the pool and release them reliably.

Long-lived connections must not remain attached to individual requests unnecessarily.

---

# 70. Query Discipline

Database queries should be reviewed for:

* correctness
* index usage
* cardinality
* locking
* transaction scope
* N+1 behavior
* unnecessary round trips
* pagination behavior

Performance work should be based on evidence.

---

# 71. N+1 Queries

The backend should explicitly guard against N+1 query patterns.

Bad:

```text
Fetch 100 projects
      ↓
100 additional queries
```

Preferred:

```text
Fetch projects
      ↓
Appropriate joined / batched data retrieval
```

The correct strategy depends on the query and domain.

---

# 72. Caching Strategy

Caching should be introduced only where:

* repeated reads are expensive
* data changes relatively infrequently
* stale data is acceptable
* cache invalidation can be understood

The system should never require a cache to preserve the correctness of primary business data.

---

# 73. Security Boundaries

The backend must account for:

* authentication
* authorization
* input validation
* SQL injection
* XSS-related API concerns
* CSRF where applicable
* secrets
* rate limiting
* audit logging
* dependency vulnerabilities
* secure headers
* encryption in transit

The website strategy explicitly identifies CSP, CSRF, HSTS, rate limiting, dependency scanning, secrets management, and audit logging as security requirements.

Detailed security controls belong in `10-security-architecture.md`.

---

# 74. Secrets

Secrets must be provided through environment-specific secret management.

Examples:

```text
DATABASE_URL
REDIS_URL
OAUTH_CLIENT_SECRET
EMAIL_API_KEY
PAYMENT_PROVIDER_SECRET
```

Secrets must never be committed to Git.

---

# 75. API Documentation

The OpenAPI document generated by `@nestjs/swagger` (served at `/api/v1/docs` outside production) should be treated as a first-class API contract. Decorate DTOs and controllers so the generated document stays accurate.

Documentation should provide:

* endpoint descriptions
* authentication requirements
* request schemas
* response schemas
* error responses
* examples

Public developer APIs should receive stronger documentation standards than internal endpoints.

---

# 76. API Contract Stability

Once an API is consumed externally, changes must consider backward compatibility.

Avoid casually:

* renaming fields
* removing fields
* changing field types
* changing semantic meaning
* changing error formats

Breaking changes require deliberate versioning or migration strategy.

---

# 77. Dependency Management

Backend dependencies should be minimized.

Every dependency introduces:

```text
Security Risk
Maintenance Cost
Upgrade Cost
Operational Behavior
```

A dependency should therefore have a clear reason to exist.

---

# 78. Framework Usage

NestJS should provide:

* routing (controllers)
* dependency injection and module wiring
* request validation and transformation (pipes)
* cross-cutting concerns (guards, filters, interceptors)
* OpenAPI generation
* middleware support

It should not become the location where all business architecture lives.

Business logic must remain framework-independent where practical.

---

# 79. Business Logic Rule

If removing NestJS would require rewriting the majority of a business rule, that business rule is probably in the wrong layer.

Preferred:

```text
NestJS controller
   ↓
Service (application)
   ↓
Domain
```

Not:

```text
NestJS controller
   ↓
All Business Logic
```

---

# 80. External AI Integrations

Future AI capabilities should be treated as external infrastructure capabilities.

Conceptually:

```text
Application
    ↓
AI Provider Interface
    ↓
AI Adapter
    ↓
Provider
```

The application should not become tightly coupled to a single AI provider.

The website strategy identifies future AI workloads and a constrained RAG architecture using PostgreSQL/pgvector as a future direction.

That capability is not part of the initial backend requirement.

---

# 81. Content Integration

The website strategy proposes a dual content architecture:

* Payload CMS for structured data requiring GUI management
* Velite for file-based MDX content

This means the NestJS backend should not automatically become the owner of every piece of website content. Academy course content is the first decided case: it is authored as files in `content/academy` and published into PostgreSQL by an operator command ([ADR-0013](../02-adr/0013-academy-content-workflow.md)).

Content ownership must be explicitly determined per content type.

The final integration boundary should be documented before implementation.

---

# 82. Backend Ownership Model

The backend owns:

```text
Identity
Business Workflows
Customer Data
Academy Operations
Consulting Operations
Projects
Platform Operations
Transactional State
```

The frontend owns:

```text
Presentation
Navigation
Client Interaction
Rendering
User Experience
```

Content systems may own:

```text
Editorial Content
Structured Publishing Data
```

Ownership should remain explicit.

---

# 83. Module Dependency Matrix

The initial dependency model is:

| Module         | Identity | Academy | Consulting | Projects |  Content | Communications | Analytics |
| -------------- | -------: | ------: | ---------: | -------: | -------: | -------------: | --------: |
| Identity       |        - |       - |          - |        - |        - |              - |         - |
| Academy        |     Read |       - |          - |        - | Possible |         Events |    Events |
| Consulting     |     Read |       - |          - | Possible | Possible |         Events |    Events |
| Projects       |     Read |       - |   Possible |        - | Possible |         Events |    Events |
| Content        |     Read |       - |          - |        - |        - |         Events |    Events |
| Communications |     Read |  Events |     Events |   Events |   Events |              - |         - |
| Analytics      |     Read |  Events |     Events |   Events |   Events |         Events |         - |

This is a conceptual dependency map.

Actual dependencies must be justified at implementation time.

---

# 84. Identity as a Platform Dependency

Identity should sit below business modules.

Conceptually:

```text
             Identity
           /    |     \
          /     |      \
     Academy Consulting Projects
```

The inverse should not occur.

Identity must not become dependent on business-specific modules.

---

# 85. Communications as a Consumer

Communications should generally consume business events.

Example:

```text
Consulting
    │
    ▼
ConsultationRequested
    │
    ▼
Communications
    │
    ▼
Email / Notification
```

This prevents every business module from becoming tightly coupled to email implementation.

---

# 86. Analytics as a Consumer

Analytics should generally consume business events.

Example:

```text
CoursePublished
      │
      ├── Analytics
      └── Communications
```

Core business operations should not fail merely because analytics processing is unavailable unless the metric is itself business-critical.

---

# 87. Observability as Cross-Cutting Infrastructure

Observability must exist across modules.

Every important operation should be traceable from:

```text
HTTP Request
     ↓
Application Use Case
     ↓
Database / Provider
```

This supports the established principle that observability is part of architecture rather than an afterthought.

---

# 88. Production Failure Model

The backend must explicitly account for:

```text
Database unavailable
Redis unavailable
External API unavailable
Network timeout
Duplicate request
Duplicate webhook
Worker failure
Deployment failure
Partial processing
```

For each critical integration, engineers must define:

```text
Timeout
Retry
Idempotency
Fallback
Alerting
Recovery
```

---

# 89. Graceful Degradation

Not every dependency is equally critical.

Example:

```text
Analytics unavailable
       ↓
Core operation continues
       ↓
Event retained / retry scheduled
```

Whereas:

```text
PostgreSQL unavailable
       ↓
Transactional operation cannot safely continue
```

The backend should distinguish critical dependencies from optional capabilities.

---

# 90. Operational Boundaries

The backend should expose operationally meaningful boundaries:

```text
API
Database
Cache
Background Jobs
External Providers
```

Each boundary should have independent health, logging, and failure semantics where practical.

---

# 91. Backend Evolution

The expected progression is:

```text
NestJS Modular Monolith
          │
          ▼
Strong Domain Boundaries
          │
          ▼
Measured Growth
          │
          ├───────────────┐
          ▼               ▼
Independent Worker    Service Candidate
          │               │
          └───────┬───────┘
                  ▼
         Selective Extraction
```

The monolith remains the default until evidence indicates otherwise.

---

# 92. Service Extraction Requirements

Before extracting a module, verify:

```text
□ Clear domain ownership
□ Stable API boundary
□ Independent operational requirements
□ Independent deployment value
□ Meaningful scaling difference
□ Explicit data ownership
□ Observability
□ Security boundary
□ Team ownership
□ Failure semantics
```

If these conditions are not present, extraction is probably premature.

---

# 93. Backend Anti-Patterns

The following are prohibited by default:

### God Controller

One controller contains most application behavior.

### God Service

One service coordinates unrelated domains.

### Shared Database Mutation

One module directly mutates another module's tables.

### Generic Repository Everywhere

Abstracting persistence without a meaningful reason.

### Global Utility Dump

Business logic hidden inside miscellaneous helpers.

### Infrastructure Leakage

Domain code importing NestJS, Prisma, Redis, or provider SDKs.

### Hidden Coupling

Modules depending on internal implementation details.

### Premature Microservices

Creating services before operational requirements justify them.

---

# 94. Definition of a Healthy Module

A healthy module has:

```text
Clear Responsibility
       +
Owned Data
       +
Explicit Interface
       +
Controlled Dependencies
       +
Test Coverage
       +
Documentation
       +
Operational Ownership
```

A module that cannot satisfy these properties should be reconsidered before expanding.

---

# 95. Backend Development Checklist

Before implementing a new backend capability:

```text
□ Identify the owning module

□ Identify the business use case

□ Identify the domain rules

□ Identify data ownership

□ Identify required external dependencies

□ Define transaction boundary

□ Define authorization requirements

□ Define failure behavior

□ Define observability

□ Define API contract

□ Define tests

□ Consider idempotency

□ Consider backward compatibility

□ Determine whether an ADR is required
```

---

# 96. Current Decisions

The following decisions are considered foundational:

| Area                | Decision                      |
| ------------------- | ----------------------------- |
| Backend             | NestJS (ADR-0011)             |
| Language            | TypeScript (strict, ESM)      |
| Architecture        | Modular monolith              |
| Domain organization | Feature/domain-oriented       |
| Architectural style | Clean Architecture principles |
| Database            | PostgreSQL                    |
| Data access         | Prisma ORM (ADR-0012)         |
| Validation          | class-validator DTOs; Zod for config and content |
| Migrations          | Prisma Migrate, reviewed SQL, forward-only |
| API                 | REST                          |
| API contract        | OpenAPI (`@nestjs/swagger`)   |
| Cache               | Redis where justified         |
| Testing             | Vitest                        |
| Runtime             | Docker                        |
| CI/CD               | GitHub Actions                |
| Service extraction  | Evidence-driven               |

These align with the established architecture foundation.

---

# 97. Future Considerations

The following remain intentionally open:

* message broker
* dedicated workers
* event bus
* advanced event-driven architecture
* API gateway
* service mesh
* independent service databases
* advanced CQRS
* event sourcing
* GraphQL
* gRPC
* multi-region backend
* dedicated AI infrastructure

None are current requirements.

---

# 98. Architecture Review Triggers

Review this architecture when:

* API throughput becomes a measured bottleneck
* database performance becomes a measured bottleneck
* module boundaries become unstable
* cross-module dependencies multiply
* deployments become operationally expensive
* a module requires independent scaling
* background workloads become substantial
* external provider integrations become numerous
* multiple engineering teams require independent ownership

Architecture changes should be evidence-driven.

---

# 99. Backend Architecture Success Criteria

The backend architecture is successful when an engineer can:

1. Identify the correct module for a feature.
2. Identify the correct layer for business logic.
3. Identify who owns the data.
4. Understand the request lifecycle.
5. Write and review SQL confidently.
6. Define a transaction boundary.
7. Handle dependency failure explicitly.
8. Add an integration without contaminating domain logic.
9. Test business behavior independently of infrastructure.
10. Understand how a module could eventually become a service.

---

# 100. Final Principle

The Frixel backend should be:

> **Simple to deploy, explicit in structure, strict about boundaries, and capable of evolving without premature distributed-system complexity.**

The target architecture is not the most sophisticated architecture possible.

It is the simplest architecture that gives Frixel:

```text
Correctness
+
Security
+
Maintainability
+
Operational Visibility
+
Product Flexibility
+
Future Optionality
```

That is the standard the backend must meet before production features are built.

---

# 101. Next Document

The next architecture document is:

```text
07-frontend-architecture.md
```

It will define the concrete frontend architecture around the established **Next.js direction**, including:

* single-app vs multi-app decision
* App Router
* Server Components
* Client Components
* route organization
* layouts
* authentication
* API consumption
* data fetching
* caching
* forms
* error boundaries
* loading states
* accessibility
* frontend/backend boundaries
* future Customer and Developer Portal evolution
