# Frixel Labs - Architecture Principles

**Document ID:** FRX-ARCH-003
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Company-wide technical architecture
**Last Updated:** August 2026

---

# 1. Purpose

This document defines the architectural principles governing the design, implementation, operation, and evolution of Frixel Labs systems.

These principles exist to ensure that different engineers and teams make compatible architectural decisions even when working on different products or domains.

The principles apply to:

* the Frixel platform
* public web experiences
* Academy systems
* customer experiences
* developer experiences
* internal systems
* consulting projects where Frixel standards are applicable
* future SaaS products
* future AI systems
* future infrastructure products

The principles establish **constraints and defaults**, not rigid implementation rules.

---

# 2. Relationship to Other Architecture Documents

This document sits between the system context and concrete implementation architecture.

```text
01-architecture-overview.md
        │
        │ What the architecture looks like
        ▼
02-system-context.md
        │
        │ What exists around the system
        ▼
03-architecture-principles.md
        │
        │ Rules governing architectural decisions
        ▼
04-monorepo-architecture.md
        │
        ▼
05-application-architecture.md
        │
        ▼
06-backend-architecture.md
        │
        ▼
07-frontend-architecture.md
        │
        ▼
08-data-architecture.md
        │
        ▼
09-infrastructure-architecture.md
```

The principles in this document apply to all subsequent architecture decisions.

---

# 3. Core Architectural Philosophy

Frixel follows:

> **Start simple, establish boundaries early, and introduce complexity only when the system has earned it.**

The intended evolution is:

```text
Simple System
      ↓
Clear Boundaries
      ↓
Modular System
      ↓
Measured Growth
      ↓
Targeted Complexity
      ↓
Independent Scaling
      ↓
Service Extraction Where Justified
```

The architecture should evolve in response to real requirements rather than anticipated requirements.

---

# 4. Principle 1 - Simplicity Before Scale

Frixel should choose the simplest architecture capable of satisfying current requirements.

Complexity has a cost:

* more infrastructure
* more failure modes
* more operational work
* more deployment complexity
* more debugging complexity
* more knowledge requirements
* more opportunities for inconsistency

Therefore:

> **Do not introduce architectural complexity to solve a problem that does not yet exist.**

This is the primary reason the initial architecture favors a modular monolith rather than microservices.

### Preferred

```text
One Application
     ↓
Strong Internal Boundaries
```

### Not preferred without evidence

```text
Application
   ↓
Service A
Service B
Service C
Service D
Message Broker
Service Discovery
Distributed Tracing
...
```

Distributed architecture remains a future option when justified.

---

# 5. Principle 2 - Boundaries Before Distribution

Frixel should establish logical domain boundaries before considering physical service boundaries.

A modular monolith should therefore be treated as an architectural foundation rather than a temporary lack of sophistication.

```text
             Frixel Application
                    │
      ┌─────────────┼─────────────┐
      │             │             │
   Academy      Consulting      Projects
      │             │             │
      └─────────────┼─────────────┘
                    │
              Shared Platform
```

Each domain should have clear:

* responsibilities
* interfaces
* data ownership
* dependencies
* failure behavior

If a domain eventually needs independent deployment or scaling, a well-defined boundary provides the starting point for extraction.

---

# 6. Principle 3 - Domain Ownership

Every meaningful business capability must have an identifiable owner.

A module should answer:

> What business responsibility does this module own?

Examples include:

```text
Academy
    ├── Courses
    ├── Lessons
    ├── Enrollments
    └── Learning Progress

Consulting
    ├── Consultations
    ├── Engagements
    └── Client Delivery

Projects
    ├── Projects
    ├── Project Lifecycle
    └── Project Metadata
```

Ownership must include behavior and data.

A domain should not merely be a folder containing unrelated functionality.

---

# 7. Principle 4 - Explicit Dependencies

Dependencies between domains must be intentional.

A module should not reach into another module's internal implementation simply because the source code is available.

Prefer:

```text
Academy
   │
   ▼
Academy Public Interface
   │
   ▼
Other Domain
```

over:

```text
Academy
   │
   └── directly accesses Consulting internals
```

Internal implementation details should remain private to the owning module.

---

# 8. Principle 5 - Dependency Direction

Dependencies should generally point toward stable business abstractions rather than volatile infrastructure details.

The application architecture should follow:

```text
Interface
    ↓
Application
    ↓
Domain
    ↓
Infrastructure
```

The domain should not depend directly on:

* HTTP frameworks
* database drivers
* Redis clients
* cloud SDKs
* payment providers
* email providers
* AI providers

Infrastructure implements the interfaces required by the application.

This allows infrastructure choices to evolve without unnecessarily changing business logic.

---

# 9. Principle 6 - Business Logic Belongs to the Domain

Business rules must have a clear home.

Controllers, routes, UI components, database queries, and infrastructure adapters should not become repositories for business logic.

Prefer:

```text
HTTP Request
     ↓
API Layer
     ↓
Application Use Case
     ↓
Domain Logic
     ↓
Infrastructure
```

This improves:

* testability
* reasoning
* reuse
* maintainability
* separation of concerns

---

# 10. Principle 7 - API-First Contracts

Frixel systems should treat APIs as explicit contracts between clients and backend capabilities.

The API boundary should define:

* request shape
* response shape
* validation
* authentication requirements
* authorization requirements
* errors
* pagination
* filtering
* versioning
* compatibility expectations

Frontend applications should not depend on undocumented backend behavior.

Likewise, backend implementation details should not leak into public API contracts.

---

# 11. Principle 8 - Data Ownership

Every significant data entity must have a clear owning domain.

For example:

```text
Academy
    owns → Course
    owns → Lesson
    owns → Enrollment

Projects
    owns → Project

Identity
    owns → User
    owns → Organization
    owns → Role
```

Other modules may consume data through approved interfaces.

They should not casually mutate another domain's data.

This principle is particularly important because Frixel initially uses PostgreSQL as a shared system of record.

A shared database does **not** mean shared ownership of everything inside it.

---

# 12. Principle 9 - PostgreSQL Is a System of Record

PostgreSQL is the primary system of record for transactional Frixel data.

The architecture should favor:

```text
Application
     ↓
PostgreSQL
```

over introducing additional persistence technologies without a clear requirement.

Redis may be used where caching or transient data provides measurable value.

It must not silently become the authoritative source for business-critical transactional state.

---

# 13. Principle 10 - External Providers Are Isolated

External providers must not become deeply embedded in domain logic.

Examples include:

* payment providers
* email providers
* OAuth providers
* AI providers
* analytics providers
* cloud services
* object storage

The preferred model is:

```text
Frixel Domain
      ↓
Application Interface
      ↓
Provider Adapter
      ↓
External Provider
```

This protects Frixel from unnecessary provider coupling.

The system context explicitly identifies external integrations as boundaries requiring isolation.

---

# 14. Principle 11 - Security Is an Architectural Property

Security must be designed into system boundaries rather than added after implementation.

Security considerations apply to:

* identity
* authentication
* authorization
* data access
* APIs
* infrastructure
* secrets
* external integrations
* logging
* deployment

Security controls should exist at the appropriate layer.

For example:

```text
Authentication
      ↓
Authorization
      ↓
Domain Access Control
      ↓
Data Access
```

Authentication alone does not establish authorization.

---

# 15. Principle 12 - Least Privilege

Every actor and component should receive only the permissions required to perform its responsibility.

This applies to:

* users
* administrators
* service accounts
* CI/CD
* applications
* database users
* infrastructure components
* API credentials

Permissions should be explicit rather than inherited accidentally.

---

# 16. Principle 13 - Multi-Tenant Boundaries Must Be Explicit

Where Frixel systems contain organization or customer data, tenant boundaries must be enforced deliberately.

The architecture should identify:

```text
User
  ↓
Organization
  ↓
Resource
```

Access decisions should verify that the authenticated actor is authorized to access the requested organization's resource.

Customer isolation should be enforced at the application layer and, where appropriate, supported by database controls.

---

# 17. Principle 14 - Failure Is Part of the Design

Every important operation should have an expected failure model.

Architecture should consider:

* provider unavailable
* database unavailable
* cache unavailable
* network failure
* timeout
* duplicate request
* invalid state
* partial operation
* background job failure

The system should define:

```text
Failure
   ↓
Detect
   ↓
Contain
   ↓
Recover / Retry / Fail Safely
   ↓
Observe
```

A feature is not architecturally complete if only its successful execution path has been considered.

---

# 18. Principle 15 - External Failure Must Not Corrupt Internal State

External integrations should not be allowed to arbitrarily corrupt Frixel transactional state.

Where external operations are involved, the architecture must explicitly consider:

* transaction boundaries
* idempotency
* retries
* timeouts
* reconciliation
* partial failure
* eventual consistency

The exact mechanism belongs to the relevant application and integration architecture.

---

# 19. Principle 16 - Observability Is a First-Class Concern

Production systems must expose enough information to understand their behavior.

Frixel systems should progressively support:

```text
Logs
  +
Metrics
  +
Traces
  +
Health Checks
  +
Alerts
```

Observability should answer:

* Is the system healthy?
* What failed?
* Where did it fail?
* Who was affected?
* How frequently does it happen?
* What changed?
* Can the failure be reproduced?

The architecture overview already establishes structured logs, metrics, and tracing as the observability direction.

---

# 20. Principle 17 - Design for Testability

Architectural boundaries should make important behavior testable without requiring the entire system to run.

The architecture should support:

```text
Unit Tests
    ↓
Module Tests
    ↓
Integration Tests
    ↓
Contract Tests
    ↓
End-to-End Tests
```

Testing strategy will be defined in the engineering and quality documentation.

Architecture must nevertheless preserve the boundaries that make meaningful testing possible.

---

# 21. Principle 18 - Prefer Explicitness Over Magic

Frixel systems should favor behavior that engineers can easily discover and reason about.

Prefer:

* explicit configuration
* explicit dependencies
* explicit interfaces
* explicit transactions
* explicit authorization
* explicit error handling

Avoid unnecessary framework magic or implicit behavior that makes production behavior difficult to understand.

This does not prohibit framework features.

It establishes a preference for understandable systems.

---

# 22. Principle 19 - Configuration Is Environment-Specific

Environment-specific behavior must be controlled through configuration rather than source-code modification.

The major environments are:

```text
Development
     ↓
Staging
     ↓
Production
```

Configuration should be:

* explicit
* validated
* secure
* environment-aware
* observable where appropriate

Secrets must never be committed to source control.

---

# 23. Principle 20 - Infrastructure Should Serve the Application

Infrastructure should exist to satisfy application requirements.

The order should be:

```text
Requirement
    ↓
Architecture
    ↓
Infrastructure Need
    ↓
Infrastructure Choice
```

Not:

```text
Interesting Technology
    ↓
Find a Problem
```

Technology selection should therefore be driven by:

* requirements
* reliability
* operational cost
* security
* maintainability
* team capability
* ecosystem maturity

---

# 24. Principle 21 - Minimize Shared Mutable State

Shared mutable state increases coupling and makes failures harder to reason about.

Where possible:

* establish clear ownership
* minimize global state
* avoid hidden state
* make state transitions explicit
* define concurrency behavior

This is particularly important for:

* caches
* background jobs
* distributed workflows
* user sessions
* asynchronous processing

---

# 25. Principle 22 - Idempotency for Retryable Operations

Operations that may be retried must be designed with idempotency in mind.

This is especially important for:

* payments
* webhooks
* background jobs
* external API calls
* asynchronous commands
* provisioning operations

A retry should not unintentionally produce multiple business effects.

---

# 26. Principle 23 - Backward Compatibility Matters

Public contracts should not be broken casually.

Changes to:

* APIs
* events
* SDKs
* database interfaces
* public packages
* external integrations

must consider existing consumers.

Prefer:

```text
Add
  ↓
Deprecate
  ↓
Migrate
  ↓
Remove
```

over:

```text
Break
  ↓
Notify Users Later
```

The exact versioning policy belongs in API and engineering standards.

---

# 27. Principle 24 - Documentation Is Part of the Architecture

Architectural knowledge should not exist exclusively in engineers' heads.

Important decisions should be represented through:

* architecture documents
* ADRs
* diagrams
* API specifications
* runbooks
* code documentation where appropriate

The architecture should remain understandable even as individual engineers join or leave the organization.

---

# 28. Principle 25 - ADRs for Significant Decisions

Significant architectural decisions must be documented through Architecture Decision Records.

An ADR should normally capture:

```text
Context
Decision
Alternatives
Trade-offs
Consequences
Status
```

Examples include:

* monorepo
* modular monolith
* frontend application strategy
* authentication
* database strategy
* caching
* event architecture
* deployment model
* service extraction

Architecture documents describe the current model.

ADRs explain why significant decisions were made.

---

# 29. Principle 26 - Avoid Premature Abstraction

Abstraction should solve a demonstrated problem.

Do not create an abstraction solely because:

* two things look similar
* a design pattern recommends it
* future reuse is imaginable
* a framework encourages it

Prefer:

```text
Concrete Requirement
       ↓
Repeated Pattern
       ↓
Stable Concept
       ↓
Intentional Abstraction
```

This reduces unnecessary indirection.

---

# 30. Principle 27 - Optimize for Change

Architecture should make common changes safe.

The system should make it reasonably easy to:

* add a domain capability
* modify an existing workflow
* replace an external provider
* change infrastructure
* add a client
* introduce a new product surface

without requiring unrelated parts of the system to change.

---

# 31. Principle 28 - Optimize for Developer Productivity

The architecture should help engineers understand and modify the system without excessive infrastructure overhead.

This directly aligns with the architecture overview's stated optimization goals of developer productivity, maintainability, product flexibility, operational simplicity, security, and evolution.

An architectural decision that makes a theoretically scalable system significantly harder to develop and operate should require strong justification.

---

# 32. Principle 29 - Performance Must Be Measured

Performance decisions should be based on measurements and requirements.

Do not introduce:

* caching
* queues
* denormalization
* replicas
* specialized databases
* distributed processing

simply because they are theoretically faster.

The preferred sequence is:

```text
Requirement
    ↓
Measure
    ↓
Identify Bottleneck
    ↓
Optimize
    ↓
Measure Again
```

---

# 33. Principle 30 - Optimize for Operational Simplicity

Every additional component introduces operational responsibility.

Before adding a component, consider:

* Why is it required?
* Who operates it?
* How is it monitored?
* How does it fail?
* How is it backed up?
* How is it upgraded?
* What happens when it is unavailable?
* What does it cost?

The architecture explicitly prioritizes operational simplicity over theoretical scalability.

---

# 34. Principle 31 - Progressive Complexity

Complexity should be introduced in stages.

```text
Stage 1
Simple synchronous application

Stage 2
Modular monolith

Stage 3
Background processing where justified

Stage 4
Selective asynchronous workflows

Stage 5
Independent workers or components

Stage 6
Service extraction where justified
```

Not every system will reach every stage.

The architecture should stop adding complexity once the requirements are satisfied.

---

# 35. Principle 32 - Service Extraction Requires Evidence

A module should not become a service simply because its boundaries are clean.

Extraction should require evidence such as:

* independent scaling requirements
* independent deployment requirements
* strong operational isolation requirements
* materially different reliability requirements
* clear ownership
* clear data boundaries
* sufficient operational maturity

The decision should be recorded in an ADR.

The existing architecture explicitly follows **"monolith first, extraction when justified."**

---

# 36. Principle 33 - Future Capability Must Not Dictate Current Complexity

Frixel intends to support future:

* SaaS products
* AI products
* developer tools
* infrastructure products
* mobile clients
* public developer APIs
* event-driven infrastructure

These possibilities should influence architectural boundaries but should not force implementation today.

The architecture overview explicitly classifies these as future considerations rather than current implementation requirements.

Therefore:

> **Design for evolution, not for imaginary scale.**

---

# 37. Principle 34 - Platform Capabilities Should Remain Reusable

Capabilities that genuinely belong to the Frixel platform should be designed for reuse.

Examples may include:

* identity
* organizations
* permissions
* notifications
* content infrastructure
* analytics foundations

However, platform capabilities must not become a dumping ground for unrelated business logic.

A capability becomes a platform capability when multiple products or domains genuinely depend on it.

---

# 38. Principle 35 - Product Boundaries Must Protect the Platform

Future products should consume shared platform capabilities without making the core platform dependent on every product.

Preferred:

```text
             Frixel Platform
              /     |     \
             /      |      \
        Academy  Consulting  Product
```

Avoid:

```text
Product A
    ↓
Core Platform
    ↓
Product B
    ↓
Product C
    ↓
Product A
```

Circular product dependencies create organizational and technical coupling.

---

# 39. Principle 36 - Architecture Should Reflect Business Boundaries

Technical boundaries should correspond to meaningful business capabilities wherever practical.

The architecture should not be divided arbitrarily into:

```text
Controllers
Services
Repositories
Utils
Helpers
...
```

without understanding the business domains those components serve.

Frixel favors domain-oriented organization because business boundaries provide a more stable basis for ownership and evolution.

---

# 40. Principle 37 - Public Interfaces Should Be Smaller Than Internals

Internal implementations may be complex.

Public interfaces should remain intentionally small.

```text
Internal Complexity
        │
        ▼
Stable Interface
        │
        ▼
Consumers
```

This reduces coupling and makes future implementation changes safer.

---

# 41. Principle 38 - Architecture Exceptions Must Be Explicit

Architectural principles are defaults, not excuses for undocumented exceptions.

When an important rule must be broken, document:

```text
Rule
  ↓
Reason for Exception
  ↓
Risk
  ↓
Mitigation
  ↓
Review Date / Trigger
```

An exception should be a conscious engineering decision.

---

# 42. Principle 39 - Architecture Should Be Reversible Where Possible

Prefer decisions that can be changed without rewriting the entire system.

Examples:

* provider adapters
* modular boundaries
* explicit interfaces
* configuration
* versioned APIs

Be especially deliberate with decisions that create:

* irreversible data structures
* public contracts
* major infrastructure commitments
* vendor lock-in

---

# 43. Principle 40 - Architecture Should Be Evidence-Driven

Architectural decisions should use evidence where evidence is available.

Useful evidence includes:

* production metrics
* incident history
* customer requirements
* developer feedback
* load tests
* security findings
* operational cost
* maintenance burden

Architecture should not be driven primarily by:

* hype
* fashion
* conference trends
* resume-driven development
* theoretical scale
* technology preference without requirements

---

# 44. Architectural Decision Test

Before introducing a significant architectural change, answer:

```text
1. What problem are we solving?

2. Is the problem real today?

3. What happens if we do nothing?

4. What simpler alternatives exist?

5. What new complexity does this introduce?

6. Who operates the new components?

7. What are the failure modes?

8. How will we observe it?

9. How will we test it?

10. Can we reverse the decision?

11. Does it preserve domain boundaries?

12. Does it improve the system enough to justify its cost?
```

If these questions cannot be answered clearly, the decision is probably not ready.

---

# 45. Architectural Priority Order

When principles conflict, the following priority generally applies:

```text
1. Security
2. Correctness
3. Reliability
4. Maintainability
5. Operational Simplicity
6. Developer Productivity
7. Performance
8. Scalability
9. Optimization
```

This is a guideline rather than an absolute mathematical ranking.

Specific systems may justify different trade-offs.

The important requirement is that the trade-off is explicit.

---

# 46. Current Architectural Defaults

The following defaults are currently established:

| Concern                  | Default                                       |
| ------------------------ | --------------------------------------------- |
| Repository               | Monorepo                                      |
| Application architecture | Modular monolith                              |
| Organization             | Domain / feature-oriented                     |
| Architectural style      | Clean Architecture principles                 |
| API                      | REST                                          |
| Primary database         | PostgreSQL                                    |
| Cache                    | Redis where justified                         |
| Containers               | Docker                                        |
| CI/CD                    | GitHub Actions                                |
| Infrastructure           | IaC as maturity requires                      |
| Service evolution        | Monolith first, extraction when justified     |
| Observability            | Structured logs, metrics, tracing as required |

These align with the current architecture overview.

---

# 47. Future Considerations

The following remain deliberately open:

* exact cloud provider
* hosting topology
* event infrastructure
* AI provider strategy
* object storage
* analytics provider
* external identity providers
* payment providers
* service extraction
* multi-region deployment

These should be decided when requirements justify them rather than being predetermined at this stage. The system context explicitly keeps these decisions open.

---

# 48. Principle Summary

The Frixel architecture can be summarized as:

```text
                     Frixel Architecture
                              │
               ┌──────────────┼──────────────┐
               │              │              │
           Simplicity      Security       Clarity
               │              │              │
               └──────────────┼──────────────┘
                              │
                      Strong Boundaries
                              │
                      Domain Ownership
                              │
                    Explicit Dependencies
                              │
                    Observable Systems
                              │
                    Measured Complexity
                              │
                     Controlled Evolution
```

The architecture should remain understandable as Frixel grows.

---

# 49. Final Principle

Frixel does not optimize for having the most sophisticated architecture.

It optimizes for having the **right architecture for the current stage of the company while preserving a credible path to the future**.

The governing principle is:

> **Build the simplest system that satisfies today's requirements, establish boundaries that protect tomorrow's options, and introduce complexity only when evidence justifies it.**

---

# 50. Next Document

The next architecture document is:

```text
04-monorepo-architecture.md
```

That document will translate these principles into the physical repository structure.

It will define:

* `apps/`
* `packages/`
* `infra/`
* `tooling/`
* `scripts/`
* `.github/`
* `docs/`
* ownership
* dependency rules
* import boundaries
* shared package policy
* application boundaries
* future extraction strategy
