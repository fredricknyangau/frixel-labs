# ADR-0009: Service Extraction Criteria

**Status:** Accepted
**Date:** 2026-10-05

## Context

Frixel Labs is initially structured as a modular monolith.

The modular monolith provides strong internal boundaries while keeping deployment, operations, development, and data management relatively simple. This is the preferred starting point because Frixel does not yet have sufficient evidence that independently deployed services are required across the platform.

As Frixel grows, individual modules may develop requirements that differ materially from the rest of the system.

Potential examples include:

* significantly different scaling requirements
* independent deployment requirements
* substantially different availability requirements
* isolated security requirements
* independent ownership
* incompatible technology requirements
* heavy asynchronous workloads
* infrastructure isolation requirements
* independently evolving data ownership
* operational characteristics that make continued co-location undesirable

The existence of a module boundary does not automatically justify extracting that module into a separate service.

Service extraction introduces additional complexity:

* network communication
* distributed failure modes
* deployment coordination
* service discovery
* authentication between services
* distributed observability
* data synchronization
* eventual consistency
* independent infrastructure
* more complex local development
* more complicated testing
* additional operational cost

Frixel therefore needs explicit criteria for determining when service extraction is justified.

## Decision

Frixel Labs will **retain modules inside the modular monolith by default**.

A module may be extracted into an independently deployable service only when there is clear evidence that the benefits of independent deployment and operational isolation outweigh the additional distributed-system complexity.

Service extraction is therefore an **evidence-driven architectural decision**, not a default scaling strategy.

The following progression is preferred:

```text
Modular Monolith
       ↓
Strengthen Module Boundary
       ↓
Measure Actual Constraints
       ↓
Evaluate Extraction
       ↓
Explicit ADR
       ↓
Independent Service
```

A module should not be extracted simply because it is large, because it has many files, or because microservices are considered a modern architecture pattern.

## Extraction Criteria

A service extraction should normally require one or more strong drivers from the following categories.

### 1. Independent Scaling

Extraction may be justified when a module has substantially different resource requirements from the rest of the application.

Examples:

* CPU-intensive processing
* memory-intensive workloads
* high-volume background processing
* significantly higher request volume
* independent worker scaling requirements

The requirement should be demonstrated through measurements rather than assumptions.

A module should not be extracted merely because scaling might eventually become necessary.

### 2. Independent Deployment

Extraction may be justified when a module needs to be deployed independently of the rest of the application.

Examples:

* frequent releases that should not require application-wide deployment
* operational changes that must occur independently
* a product area with a substantially different release cadence
* deployment risk caused by coupling to unrelated modules

The benefit of independent deployment must be significant enough to justify operating another deployable system.

### 3. Availability Isolation

Extraction may be justified when one workload has materially different availability or failure-isolation requirements.

For example:

```text
Core Application
       │
       ├── Normal workload
       │
       └── High-risk / high-volume workload
```

If failure or resource exhaustion in one workload can materially affect unrelated functionality, isolation may become appropriate.

The extraction should address a demonstrated reliability problem rather than a hypothetical one.

### 4. Ownership and Organizational Boundaries

A service may be justified when a domain develops a genuinely independent ownership boundary.

Examples:

* a separate engineering team owns the domain
* a product becomes independently operated
* a business unit requires independent release and operational responsibility
* a domain becomes a separately governed platform capability

Organizational separation alone is not sufficient. The technical and operational boundary must also be clear.

### 5. Data Ownership

A module may be extracted when it has clear and independent ownership of its data.

A strong candidate should be able to define:

* authoritative data
* data access boundaries
* service-owned persistence
* public API or event contracts
* data lifecycle
* migration strategy
* backup and recovery responsibilities

A service should not be extracted while its data remains tightly coupled to unrestricted access from the rest of the application.

### 6. Security Isolation

Extraction may be justified when a domain requires materially stronger security isolation.

Examples:

* highly sensitive data
* separate administrative boundaries
* substantially different trust requirements
* regulatory or contractual isolation requirements
* infrastructure isolation requirements

Security isolation should be driven by an actual threat, compliance, or operational requirement.

### 7. Technology Isolation

A module may be extracted when its technical requirements are fundamentally incompatible with the primary application architecture.

Examples may include:

* specialized runtime requirements
* specialized compute workloads
* infrastructure unavailable within the primary runtime
* technology requirements that provide significant domain value

Technology preference alone is insufficient.

The fact that another programming language or framework could be used does not justify creating a service.

### 8. Asynchronous Workload Isolation

A module may be extracted when its workload is predominantly asynchronous and materially different from the rest of the application.

Examples:

* large-scale processing
* scheduled workloads
* independent worker fleets
* long-running computations
* high-volume event processing

Before extraction, Frixel should first evaluate whether a background worker within the modular monolith is sufficient.

```text
Modular Monolith
       ↓
Background Worker
       ↓
Measure
       ↓
Service extraction only if required
```

### 9. Infrastructure Isolation

Extraction may be justified when a module requires infrastructure characteristics that should not be shared with the primary application.

Examples:

* specialized compute
* separate networking boundaries
* dedicated storage
* separate scaling policies
* distinct deployment environments

Infrastructure isolation must provide a measurable operational benefit.

## Required Preconditions

Before extracting a module, the following conditions should normally be satisfied.

### Clear Domain Boundary

The module must have a well-defined business responsibility.

The boundary should already be visible within the modular monolith.

### Explicit Public Interface

The module must expose a deliberately designed interface.

This may be:

* an HTTP API
* an internal service contract
* an event contract
* another explicitly defined integration interface

Other services must not depend on internal implementation details.

### Explicit Data Ownership

The extracted service must own its authoritative data.

The target architecture should avoid:

```text
Service A ──┐
            ├── Shared Tables
Service B ──┘
```

as the long-term service boundary.

Instead:

```text
Service A → Service A Data
Service B → Service B Data
```

Cross-service access should occur through explicit contracts.

### Failure Model

The team must explicitly understand what happens when the extracted service is:

* unavailable
* slow
* overloaded
* returning errors
* partially deployed
* experiencing data inconsistency
* undergoing maintenance

Network failure must be treated as a normal possibility.

### Observability

The extracted service must have sufficient:

* structured logging
* metrics
* tracing where appropriate
* health checks
* error monitoring
* correlation identifiers
* operational dashboards
* alerting

Service extraction without observability is not acceptable.

### Deployment Strategy

The service must have an independently managed:

* build process
* deployment process
* configuration
* secrets
* runtime environment
* rollback procedure
* health checks

### Security Model

The service must have explicit:

* authentication
* authorization
* service-to-service trust
* secret management
* network access controls
* data access controls

### Testing Strategy

The extraction must include appropriate:

* unit tests
* integration tests
* contract tests
* service-level tests
* failure-path tests

Where contracts exist between services, contract compatibility must be tested explicitly.

## Extraction Process

Service extraction should follow a controlled sequence.

### Step 1: Identify the Constraint

Document the actual problem that the modular monolith cannot adequately address.

Examples:

```text
The payment workload is consuming resources required
by unrelated application requests.
```

or:

```text
The Academy processing workload requires independent
deployment and scaling.
```

The problem must be measurable where possible.

### Step 2: Strengthen the Existing Module

Before extraction, confirm that the problem cannot be solved by improving the module boundary or internal implementation.

Possible improvements include:

* query optimization
* indexing
* caching
* background processing
* worker isolation
* connection-pool tuning
* rate limiting
* better module boundaries
* improved infrastructure configuration

Extraction should not compensate for poor internal architecture.

### Step 3: Evaluate Alternatives

At minimum, consider:

1. keep the module in the monolith
2. improve the existing module
3. isolate a workload within the monolith
4. extract the module into a service

The preferred solution is the simplest one that solves the actual problem.

### Step 4: Define Ownership

Document:

* service responsibility
* data ownership
* API ownership
* operational ownership
* security boundary
* deployment ownership

### Step 5: Define the Contract

Document the interface between the service and the rest of the platform.

The contract should include:

* requests
* responses
* errors
* authentication
* authorization
* timeouts
* retry behavior
* idempotency
* compatibility requirements

### Step 6: Plan Data Migration

If the module currently shares PostgreSQL data with the monolith, define how its authoritative data will become independently owned.

A migration may require:

```text
Shared Data
    ↓
Introduce Explicit Ownership
    ↓
Backfill / Migrate
    ↓
Dual-read or controlled transition
    ↓
Service-owned Data
    ↓
Remove Old Access
```

The exact migration strategy depends on the domain.

### Step 7: Introduce the Service

Deploy the service with:

* independent runtime
* independent configuration
* appropriate security
* observability
* deployment automation
* rollback capability

### Step 8: Remove the Old Boundary

After migration, the monolith must no longer bypass the service contract by directly accessing service-owned internals or data.

The architectural boundary must become real rather than merely documented.

## Consequences

### Positive

* Prevents premature microservice adoption.
* Preserves the simplicity of the modular monolith.
* Establishes explicit criteria for future extraction.
* Makes service boundaries evidence-driven.
* Encourages strong module boundaries before distribution.
* Reduces unnecessary operational complexity.
* Provides a repeatable extraction process.
* Protects data ownership boundaries.
* Makes future service extraction safer and more deliberate.

### Negative

* Some workloads may remain inside the monolith longer than theoretically necessary.
* Extraction requires significant planning and migration work.
* The organization must collect operational evidence before making some architectural decisions.
* Distributed systems introduce unavoidable complexity when extraction eventually becomes necessary.
* Temporary transitional architectures may be required during data migration.

### Neutral

* Frixel is not adopting microservices as its default architecture.
* Service extraction remains a supported evolution path.
* A future service may use a different technology when justified.
* Each extracted service becomes an independently operated architectural component.

## Architectural Impact

The default architecture remains:

```text
                 Modular Monolith
┌───────────────────────────────────────────────┐
│                                               │
│  Identity │ Organizations │ Academy │ Content │
│                                               │
│  Consultancy │ Platform │ Future Domains     │
│                                               │
└───────────────────────┬───────────────────────┘
                        │
                    PostgreSQL
```

If a module meets the extraction criteria, the architecture may evolve to:

```text
                    Platform
                       │
              ┌────────┴────────┐
              │                 │
       Modular Monolith    Extracted Service
              │                 │
              │             Service-owned
              │                 Data
              │
          PostgreSQL
```

The extracted service must communicate through an explicit contract.

The architecture must not become:

```text
Monolith ────── Shared Database ────── Service
```

as a permanent arrangement.

## Decision Matrix

| Driver                     | Extraction Signal | Required Evidence                          |
| -------------------------- | ----------------- | ------------------------------------------ |
| Scaling                    | High              | Measured resource/workload difference      |
| Deployment                 | High              | Material independent release requirement   |
| Availability               | High              | Demonstrated failure/isolation requirement |
| Ownership                  | Medium/High       | Genuine independent ownership              |
| Data                       | High              | Clear authoritative data boundary          |
| Security                   | High              | Concrete isolation requirement             |
| Technology                 | Medium            | Material technical incompatibility         |
| Async workloads            | Medium/High       | Sustained workload requiring isolation     |
| Infrastructure             | Medium/High       | Concrete infrastructure requirement        |
| Developer preference       | None              | Not sufficient                             |
| "Microservices are better" | None              | Not sufficient                             |
| Future scale speculation   | None              | Not sufficient                             |

## What Does Not Justify Extraction

The following are explicitly insufficient on their own:

* A module has many files.
* A module has many database tables.
* A module has a large codebase.
* A team wants to use another framework.
* A developer prefers microservices.
* A company is expected to grow.
* The system might eventually become large.
* A module has its own domain terminology.
* A module could theoretically be deployed independently.
* A technology is popular in the industry.

The decision must be based on actual architectural or operational constraints.

## Current, Near-Term, and Future Position

### Current

* Modular monolith.
* Explicit module boundaries.
* Shared PostgreSQL deployment.
* Domain-owned data responsibilities.
* Synchronous application flows by default.
* No requirement for independently deployed business services.

### Near-Term

* Strengthen module boundaries.
* Monitor workload characteristics.
* Establish clear domain ownership.
* Measure performance and operational constraints.
* Introduce background workers where justified.
* Introduce events or an outbox only where actual requirements exist.

### Future

Service extraction may become appropriate for selected domains when the criteria in this ADR are satisfied.

Potential future service candidates must be evaluated individually rather than predetermined now.

## Related Architecture

This ADR is governed by and should be read with:

* `01-architecture/01-architecture-overview.md`
* `01-architecture/03-architecture-principles.md`
* `01-architecture/05-application-architecture.md`
* `01-architecture/06-backend-architecture.md`
* `01-architecture/08-data-architecture.md`
* `01-architecture/09-infrastructure-architecture.md`
* `01-architecture/10-security-architecture.md`
* `01-architecture/11-observability-architecture.md`

Relevant diagrams:

* `01-architecture/diagrams/03-application-architecture.md`
* `01-architecture/diagrams/04-backend-architecture.md`
* `01-architecture/diagrams/06-data-architecture.md`
* `01-architecture/diagrams/07-infrastructure-architecture.md`

## Related ADRs

* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0005: PostgreSQL as System of Record
* ADR-0006: Authentication and Authorization Model
* ADR-0008: Event Architecture
* ADR-0010: Infrastructure Strategy

## Review Conditions

This ADR should be reviewed when:

* the first service extraction is being seriously considered
* a module develops materially different scaling requirements
* independent deployment becomes a significant requirement
* a domain develops independent organizational ownership
* data ownership needs to cross the current monolith boundary
* security or compliance requirements demand isolation
* infrastructure requirements cannot reasonably be satisfied within the monolith
* distributed communication becomes a significant part of the platform
* operational complexity of the monolith becomes a demonstrated constraint

Any actual service extraction should be accompanied by a new ADR documenting:

* the service being extracted
* the problem being solved
* alternatives considered
* data ownership
* communication model
* deployment model
* security model
* operational consequences
* migration strategy

## Decision Summary

Frixel Labs will **remain a modular monolith by default**.

A module may become an independently deployed service only when measurable technical, operational, organizational, security, or scaling requirements justify the additional complexity.

The governing principle is:

> **Earn the boundary before distributing the system.**
