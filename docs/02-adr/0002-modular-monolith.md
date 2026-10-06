# ADR-0002: Modular Monolith

**Status:** Accepted
**Date:** 2026-10-05

## Context

Frixel Labs is being designed as an engineering company, consultancy, and Developer Academy, with future expansion into SaaS products, developer tools, infrastructure products, and other software capabilities.

The platform therefore needs to support multiple business domains without prematurely introducing the operational and architectural complexity of a distributed system.

The architecture must provide:

* Clear boundaries between business domains.
* Independent ownership of domain logic within the application.
* Strong separation of concerns.
* A structure that can evolve as the company grows.
* Simple local development and testing.
* Straightforward deployment and operations.
* Transactional consistency where required.
* A clear path for extracting individual modules into independent services if future requirements justify it.

A microservices architecture would provide independent deployment and scaling boundaries, but it would also introduce additional complexity in service communication, deployment, observability, distributed transactions, networking, configuration, and operational ownership.

Frixel Labs does not currently have requirements that justify this complexity.

## Decision

Frixel Labs will use a **modular monolith** as the initial application architecture.

The application will be deployed as a cohesive application while being internally divided into explicit business and technical modules.

Modules will have:

* Clearly defined responsibilities.
* Explicit public interfaces.
* Controlled dependencies.
* Domain-owned business logic.
* Explicit data ownership.
* Limited knowledge of other modules' internal implementation details.

The modular monolith is an architectural boundary, not merely a directory structure.

The initial architecture will therefore follow this general model:

```text
                    Application
                         │
        ┌────────────────┼────────────────┐
        │                │                │
     Identity       Consultancy        Academy
        │                │                │
        └────────────────┼────────────────┘
                         │
                    Shared Core
                         │
                 Infrastructure
```

The exact business modules may evolve as Frixel Labs' products and services evolve. Modules will be introduced based on meaningful domain boundaries rather than arbitrary technical decomposition.

### Deployment model

Initially, the modules will be deployed together as one application.

This provides:

* One primary application deployment boundary.
* Simple local development.
* Simple testing.
* Straightforward operational management.
* Efficient transactional workflows within the same application.
* Lower infrastructure and deployment overhead.

Internal modularity must not depend on separate processes or services to remain meaningful.

### Dependency boundaries

Modules should depend on explicit interfaces rather than directly accessing another module's internal implementation.

The preferred dependency direction is:

```text
Module A
   │
   ▼
Public interface of Module B
   │
   ▼
Module B implementation
```

The following pattern should be avoided:

```text
Module A
   │
   └──► Module B internal repository
             │
             └──► Module B internal data structures
```

Cross-module dependencies must therefore be deliberate and reviewable.

### Data ownership

Each module owns the business rules and data associated with its domain.

The modular monolith does not imply that every module receives a separate database.

Frixel Labs will initially use PostgreSQL as the system of record while maintaining logical ownership boundaries within the application and database architecture.

### Transaction boundaries

Where multiple operations belong to a single business transaction, the modular monolith allows them to participate in a controlled database transaction.

Transactions must still have explicit application-level boundaries.

The architecture should not use the modular monolith as an excuse for unrestricted access between modules.

### Evolution toward services

A module may eventually be extracted into an independent service when there is a demonstrated architectural or operational reason to do so.

Potential reasons include:

* Independent scaling requirements.
* Independent deployment requirements.
* Strong organizational ownership boundaries.
* Significant runtime isolation requirements.
* Different availability or reliability requirements.
* Technology constraints that cannot reasonably be handled inside the monolith.
* Clearly defined data ownership.
* Operational characteristics that materially differ from the rest of the application.

Service extraction is therefore an **evolutionary option**, not a current architectural requirement.

## Alternatives Considered

### 1. Microservices from the beginning

Rejected as the default architecture.

Microservices would introduce distributed-system complexity before Frixel Labs has demonstrated a requirement for it.

The additional complexity would include:

* Service discovery and networking.
* Inter-service authentication.
* Distributed tracing.
* Distributed failure handling.
* More complex deployment pipelines.
* More infrastructure.
* More complex local development.
* Distributed transactions and consistency concerns.
* Additional operational ownership.

The benefits do not currently justify these costs.

### 2. Traditional monolith without explicit modules

Rejected.

A conventional monolith could be simple to deploy, but without explicit architectural boundaries it would make domain coupling easier to introduce.

Over time this could produce:

* Shared business logic with unclear ownership.
* Direct access to internal implementation details.
* Increasing coupling between domains.
* Difficult-to-reason-about dependencies.
* More difficult future extraction.

Frixel Labs therefore requires modularity even though the application remains a single deployable unit.

### 3. Separate application per business area

Rejected as the initial strategy.

Creating separate applications for Consultancy, Academy, Content, Identity, and other domains would create multiple deployment and operational boundaries before the organization requires them.

The architecture instead allows these boundaries to exist logically first and become independent deployment boundaries later if justified.

## Consequences

### Positive

* Lower operational complexity.
* Simpler deployments.
* Easier local development.
* Easier integration testing.
* Stronger transactional consistency.
* Clear business-domain boundaries.
* Reduced infrastructure requirements.
* Lower cognitive overhead for engineers.
* A practical path toward future service extraction.
* Architecture can evolve without committing to distributed systems prematurely.

### Negative

* Modules initially share the same deployment lifecycle.
* A poorly enforced boundary can degrade into a tightly coupled monolith.
* Individual modules cannot independently scale at the infrastructure level.
* A failure in the application process can affect multiple modules.
* Independent technology choices are more constrained than in a microservices architecture.

### Neutral

The modular monolith does not prohibit future microservices.

It establishes a conservative starting point in which service extraction must be justified by actual requirements rather than assumed from the beginning.

## Architectural Impact

This decision establishes the primary application decomposition strategy for Frixel Labs.

It directly affects:

* Backend architecture.
* Application architecture.
* Data ownership.
* API design.
* Dependency management.
* Testing strategy.
* Deployment architecture.
* Observability.
* Future service extraction.

The application must preserve module boundaries even while operating as a single deployable system.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/05-application-architecture.md`
* `docs/01-architecture/06-backend-architecture.md`
* `docs/01-architecture/08-data-architecture.md`
* `docs/01-architecture/09-infrastructure-architecture.md`

## Related ADRs

* ADR-0001: Monorepo
* ADR-0004: Backend Architecture
* ADR-0005: PostgreSQL as System of Record
* ADR-0009: Service Extraction Criteria
* ADR-0010: Infrastructure Strategy

## Review Conditions

This decision should be reconsidered if:

* A module consistently requires independent scaling.
* Independent deployment becomes a material business requirement.
* A module develops substantially different availability requirements.
* Organizational ownership changes significantly.
* Operational isolation becomes necessary.
* Cross-module coupling becomes a measurable constraint.
* A service extraction is otherwise justified under ADR-0009.

Until such conditions exist, the modular monolith remains the default architecture.

## Decision Summary

Frixel Labs will begin with a **modular monolith** rather than microservices or an unstructured monolith.

The system will be modular internally, deployed simply as a cohesive application, and designed so that individual modules can be extracted into services later when real requirements justify the additional complexity.

> **Prefer strong boundaries inside a simple system before introducing distributed-system boundaries between many systems.**
