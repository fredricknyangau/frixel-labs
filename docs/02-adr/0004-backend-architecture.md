# ADR-0004: Backend Architecture

**Status:** Superseded by [ADR-0011](0011-backend-framework-nestjs.md) (2026-11-06)
**Date:** 2026-10-05

## Context

Frixel Labs requires a backend architecture capable of supporting its engineering, consultancy, Academy, and future product capabilities.

The backend must provide strong domain boundaries while remaining simple to develop, deploy, test, and operate.

The architecture needs to support:

* Domain-oriented application structure.
* Clear separation of business logic from infrastructure.
* Reliable transactional data access.
* Explicit API boundaries.
* Strong validation and error handling.
* Authentication and authorization.
* External service integrations.
* Background processing where justified.
* Observability and operational reliability.
* Future evolution without prematurely introducing distributed-system complexity.

Frixel Labs' current requirements do not justify a distributed microservices architecture or an ORM-centered persistence model.

The backend therefore needs a deliberate architecture that preserves simplicity while maintaining strong engineering boundaries.

## Decision

Frixel Labs will use **FastAPI with PostgreSQL and asyncpg**, organized as a **modular monolith** using Clean Architecture principles and domain-oriented modules.

The backend will use explicit application, domain, and infrastructure boundaries.

The high-level structure is:

```text
HTTP / API
    │
    ▼
Routers / Controllers
    │
    ▼
Application Layer
    │
    ▼
Domain Layer
    │
    ▼
Repository / Port Interfaces
    │
    ▼
Infrastructure Adapters
    │
    ├── PostgreSQL / asyncpg
    ├── Redis where justified
    ├── External APIs
    └── Other infrastructure
```

### FastAPI

FastAPI will provide the primary HTTP/API framework.

It will be responsible for:

* HTTP routing.
* Request parsing.
* Response serialization.
* API dependency injection.
* Authentication integration.
* OpenAPI generation.
* HTTP-level error handling.

Business logic should not be embedded directly inside route handlers.

### Modular backend structure

The backend will be organized around meaningful business domains rather than a purely technical global structure.

A conceptual structure is:

```text
backend/
├── core/
├── modules/
│   ├── identity/
│   ├── organizations/
│   ├── consultancy/
│   ├── academy/
│   └── content/
└── infrastructure/
```

The exact module set may evolve as Frixel Labs develops additional products and services.

Each module should own its business rules and expose controlled interfaces to other modules.

### Application layer

The application layer coordinates use cases.

It is responsible for:

* Use-case orchestration.
* Transaction boundaries.
* Authorization decisions requiring application context.
* Coordination between domain objects and infrastructure ports.
* Calling repositories and external service interfaces.

The application layer should not contain low-level database implementation details.

### Domain layer

The domain layer contains business concepts and rules that should remain independent from frameworks and infrastructure.

This may include:

* Entities.
* Value objects.
* Domain services.
* Domain rules.
* Domain events where justified.

The domain layer should not depend directly on FastAPI, PostgreSQL, asyncpg, Redis, or external service SDKs.

### Infrastructure layer

Infrastructure implementations provide the technical mechanisms required by the application.

Examples include:

* PostgreSQL repositories.
* asyncpg database access.
* Redis adapters.
* External API clients.
* File storage adapters.
* Email or messaging providers.
* Background-job infrastructure.

Infrastructure dependencies should be accessed through explicit interfaces where architectural boundaries require them.

## Data Access Decision

Frixel Labs will use **PostgreSQL with asyncpg and explicit SQL** as the primary persistence approach.

An ORM will not be the default persistence abstraction.

This decision favors:

* Explicit SQL.
* Predictable queries.
* Clear database behavior.
* Strong PostgreSQL capabilities.
* Direct control over transactions and indexes.
* Reduced abstraction between application behavior and database behavior.

Repositories may encapsulate persistence details while allowing SQL to remain explicit and reviewable.

Database transactions will be controlled at the application/use-case boundary rather than being independently committed by arbitrary repository methods.

## API Architecture

The backend will expose versioned HTTP APIs.

The initial API boundary is:

```text
/api/v1
```

The API will use REST-oriented resource and operation design where appropriate.

APIs should provide consistent:

* Request validation.
* Response schemas.
* Error responses.
* Pagination.
* Filtering.
* Sorting.
* Authentication.
* Authorization.
* Idempotency where required.

The API is a public boundary and must not expose internal domain or database implementation details unnecessarily.

## Authentication and Authorization

Authentication and authorization are backend responsibilities.

The backend remains authoritative for:

* Identity.
* Session or token validation.
* Permissions.
* Role-based access control.
* Organization membership.
* Tenant isolation.

Frontend controls may improve user experience but must never be treated as the security boundary.

The detailed authentication and authorization strategy is documented separately in ADR-0006.

## External Services

External providers will be accessed through explicit adapters rather than allowing provider-specific implementation details to spread throughout business logic.

Conceptually:

```text
Application
    │
    ▼
Provider Interface
    │
    ▼
Provider Adapter
    │
    ▼
External Service
```

This allows provider implementations to change without unnecessarily coupling domain logic to external systems.

External dependencies must also be treated as failure boundaries.

Timeouts, retries, idempotency, error classification, and observability should be applied according to the behavior and risk of each integration.

## Background Processing

Background jobs may be introduced when work does not need to block the request lifecycle or when asynchronous processing provides a clear operational benefit.

A queue or worker system should not be introduced merely because asynchronous processing is technically possible.

Examples that may justify background processing include:

* Email delivery.
* Long-running processing.
* Scheduled tasks.
* Retryable integration work.
* Resource-intensive operations.

The initial architecture does not require a distributed event-processing platform.

## Redis

Redis is considered a supporting infrastructure component rather than a system of record.

It may be used for justified workloads such as:

* Caching.
* Rate limiting.
* Short-lived coordination.
* Background-job infrastructure.

Application correctness must not depend on Redis being the authoritative source of transactional data.

## Error Handling

The backend will use explicit error classification and consistent API error responses.

Errors should distinguish between categories such as:

* Validation errors.
* Authentication failures.
* Authorization failures.
* Resource-not-found conditions.
* Business-rule violations.
* Conflict conditions.
* External dependency failures.
* Unexpected internal failures.

Internal implementation details and sensitive information must not be exposed through public API responses.

## Observability

The backend will provide structured operational visibility through:

* Structured logs.
* Request correlation.
* Metrics.
* Health checks.
* Error tracking.
* Distributed tracing where justified.

Important application operations and external dependencies should be observable without creating unnecessary telemetry complexity.

The detailed observability strategy is defined in the architecture documentation.

## Security

Security is enforced at architectural boundaries rather than being delegated to individual frontend applications.

The backend will apply:

* Input validation.
* Authentication.
* Authorization.
* Secure database access.
* Secrets management.
* Rate limiting where appropriate.
* Secure external integrations.
* Audit logging for security-sensitive actions.
* Protection against common API and application threats.

The detailed security architecture is defined separately.

## Testing

The backend architecture supports multiple testing levels:

```text
Unit Tests
    ↓
Domain / Application Tests
    ↓
Integration Tests
    ↓
API Tests
    ↓
End-to-End Tests
```

Tests should verify business behavior and architectural boundaries rather than merely increasing code coverage.

Database-dependent behavior should have appropriate integration coverage.

External providers should be tested through controlled adapters, mocks, fakes, or provider test environments as appropriate.

## Alternatives Considered

### 1. Microservices

Rejected as the initial backend architecture.

The current system does not justify the operational and distributed-systems complexity introduced by multiple independently deployed services.

The modular monolith provides stronger simplicity while preserving internal boundaries and a future service-extraction path.

### 2. Traditional layered monolith

Rejected as the primary architectural model.

A purely technical layering such as:

```text
controllers/
services/
repositories/
models/
```

does not provide sufficient domain ownership by itself.

It can encourage unrelated business domains to share implementation details and become tightly coupled.

Frixel Labs therefore combines layering principles with domain-oriented modules.

### 3. ORM-centered persistence

Rejected as the default.

An ORM could reduce some repetitive persistence code, but Frixel Labs prioritizes explicit SQL, PostgreSQL capabilities, query visibility, and predictable database behavior.

An ORM may be reconsidered for a specific use case if it provides a demonstrated benefit without undermining the established data-access principles.

### 4. Event-driven backend architecture

Rejected as the default architecture.

Events may be used where they represent meaningful domain or integration boundaries, but Frixel Labs will not introduce a distributed event broker or event-driven architecture without a demonstrated requirement.

### 5. Serverless-first backend

Rejected as the default.

Serverless infrastructure may be appropriate for specific workloads in the future, but the current architecture benefits more from a predictable long-running application model with explicit infrastructure and deployment boundaries.

## Consequences

### Positive

* Clear separation of responsibilities.
* Strong domain boundaries.
* Explicit business logic.
* Predictable PostgreSQL access.
* Simple initial deployment model.
* Strong transactional behavior.
* Easier testing of business rules.
* Clear external-service boundaries.
* Straightforward operational model.
* Future service extraction remains possible.
* Reduced framework and infrastructure coupling.

### Negative

* Engineers must maintain architectural boundaries deliberately.
* Explicit SQL requires stronger database knowledge and query discipline.
* The backend remains a single deployment boundary initially.
* Some infrastructure abstractions must be implemented explicitly.
* Future scale may require additional infrastructure and potentially service extraction.

### Neutral

This decision does not prohibit future changes to individual technologies.

The architectural principles and boundaries are more important than permanently committing Frixel Labs to a particular implementation.

## Architectural Impact

This decision establishes the foundational backend architecture for Frixel Labs.

It directly affects:

* API design.
* Domain modeling.
* Application structure.
* Database access.
* External integrations.
* Authentication and authorization.
* Background processing.
* Testing.
* Observability.
* Security.
* Deployment.

Future backend architecture changes should preserve the underlying goals of explicit boundaries, maintainability, reliability, and proportional complexity.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/03-architecture-principles.md`
* `docs/01-architecture/05-application-architecture.md`
* `docs/01-architecture/06-backend-architecture.md`
* `docs/01-architecture/08-data-architecture.md`
* `docs/01-architecture/09-infrastructure-architecture.md`
* `docs/01-architecture/10-security-architecture.md`
* `docs/01-architecture/11-observability-architecture.md`

## Related ADRs

* ADR-0001: Monorepo
* ADR-0002: Modular Monolith
* ADR-0003: Frontend Application Strategy
* ADR-0005: PostgreSQL as System of Record
* ADR-0006: Authentication and Authorization Model
* ADR-0007: API Versioning
* ADR-0008: Event Architecture
* ADR-0009: Service Extraction Criteria

## Review Conditions

This decision should be reconsidered if:

* Backend scale creates material operational constraints.
* A module requires independent deployment.
* A workload requires substantially different runtime characteristics.
* Database access requirements materially change.
* A technology provides significant benefits that cannot be achieved within the current architecture.
* Service extraction becomes justified under ADR-0009.
* The current architecture creates measurable development or operational bottlenecks.

Any significant architectural change should be documented through a new ADR.

## Decision Summary

Frixel Labs will use **FastAPI, PostgreSQL, and asyncpg**, organized as a modular monolith with domain-oriented modules and Clean Architecture principles.

Business logic will remain separated from infrastructure, SQL will remain explicit, PostgreSQL will provide authoritative transactional persistence, and external dependencies will be accessed through controlled adapters.

The architecture deliberately favors a **simple, explicit, production-oriented backend over premature distributed-system complexity**.

> **Keep business logic explicit, infrastructure replaceable, database behavior visible, and system complexity proportional to actual requirements.**
