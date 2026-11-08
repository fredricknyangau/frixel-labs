# Frixel Labs - Application Architecture

**Document ID:** FRX-ARCH-005
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Frixel application architecture
**Last Updated:** August 2026

---

# 1. Purpose

This document defines the internal architecture of Frixel applications.

It translates the repository-level architecture and architectural principles into an application-level model.

The primary focus is the **Frixel Platform API**, implemented as a **NestJS (TypeScript) modular monolith** on PostgreSQL through Prisma.

This document defines:

* application boundaries
* module boundaries
* domain organization
* application-layer responsibilities
* domain-layer responsibilities
* infrastructure responsibilities
* dependency direction
* inter-module communication
* transaction boundaries
* events
* external integrations
* background processing
* error propagation
* module ownership
* future service extraction

It does not define individual database tables, HTTP endpoints, or concrete infrastructure deployment topology. Those concerns belong to subsequent architecture documents.

---

# 2. Architectural Position

The Frixel application architecture follows this model:

```text
                    Frixel Applications
                           │
              ┌────────────┴────────────┐
              │                         │
           Next.js                  NestJS
           Web App                    API
                                        │
                              ┌─────────┴─────────┐
                              │                   │
                         Domain Modules      Platform Services
                              │                   │
                              └─────────┬─────────┘
                                        │
                              Infrastructure Layer
                                        │
                         ┌──────────────┼──────────────┐
                         │              │              │
                    PostgreSQL       Redis       External APIs
```

The current architecture deliberately favors a **small number of deployable applications with strong internal boundaries**.

---

# 3. Current Application Model

The initial Frixel platform consists primarily of:

```text
apps/
├── web/
└── api/
```

Where:

```text
apps/web
```

is the primary Next.js application.

And:

```text
apps/api
```

is the primary NestJS application.

The API is a modular monolith rather than a collection of independently deployed microservices.

This is consistent with the established architecture direction.

---

# 4. What Is an Application?

An application is a deployable runtime.

A module is not necessarily an application.

For example:

```text
Academy
Consulting
Projects
Identity
Content
```

are application modules.

They initially execute within:

```text
Frixel API
```

They should not automatically become:

```text
Academy Service
Consulting Service
Projects Service
Identity Service
```

unless future requirements justify independent deployment.

---

# 5. Modular Monolith

The primary backend is a modular monolith.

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
    Content             Projects        Communications
                           │
                           ▼
                       Analytics
```

The application is deployed together.

The modules are **not** conceptually one undifferentiated codebase.

The architecture must preserve:

* domain ownership
* explicit dependencies
* controlled interfaces
* data ownership
* independent module responsibility

The existing architecture explicitly states that the modular monolith must not become an unrestricted shared-codebase monolith.

---

# 6. Why the Modular Monolith

The modular monolith is currently the best fit for Frixel because it provides:

* simpler deployment
* simpler local development
* simpler debugging
* simpler transactions
* lower infrastructure overhead
* faster initial development
* easier integration testing
* fewer distributed-system failure modes

The costs are accepted:

* modules share a runtime
* independent scaling is limited
* poor boundaries can create coupling
* deployments affect the application as a whole

At the current stage, these trade-offs are preferable to premature microservice complexity.

---

# 7. Application Layers

Each backend module follows a layered architecture based on Clean Architecture principles.

```text
┌──────────────────────────────────────┐
│           Interface Layer            │
│       HTTP / API / External I/O      │
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│          Application Layer           │
│        Use Cases / Workflows         │
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│             Domain Layer             │
│      Business Rules / Invariants     │
└──────────────────▲───────────────────┘
                   │
                   │ implements / uses
                   │
┌──────────────────┴───────────────────┐
│        Infrastructure Layer          │
│ DB / Redis / Providers / Messaging   │
└──────────────────────────────────────┘
```

The exact implementation conventions are defined in the backend architecture document.

---

# 8. Interface Layer

The interface layer handles communication between the application and external callers.

For the HTTP API, responsibilities include:

* route definitions
* request parsing
* request validation
* authentication context
* authorization enforcement
* response serialization
* HTTP status codes
* API error translation

The interface layer should remain thin.

It should not contain complex business rules.

Preferred:

```text
HTTP Request
     ↓
Route
     ↓
Use Case
     ↓
Domain
```

Not:

```text
HTTP Request
     ↓
Massive Route Handler
     ↓
Everything
```

---

# 9. Application Layer

The application layer coordinates business use cases.

It is responsible for:

* use-case orchestration
* workflow coordination
* transaction boundaries
* authorization decisions requiring application context
* invoking domain behavior
* coordinating repositories
* coordinating external integrations through interfaces
* publishing application events

Example conceptual flow:

```text
Create Consultation
        │
        ▼
Validate Request
        │
        ▼
Authorize Actor
        │
        ▼
Execute Consultation Use Case
        │
        ├── Domain Rules
        │
        ├── Persist State
        │
        └── Publish Event
```

The application layer should coordinate rather than become a second domain layer.

---

# 10. Domain Layer

The domain layer contains business concepts and rules.

Examples include:

* Academy enrollment rules
* consulting engagement state transitions
* project lifecycle rules
* organization membership rules
* permission rules
* content publication rules

The domain should not depend directly on:

* NestJS
* Prisma or PostgreSQL drivers
* Redis
* HTTP clients
* cloud SDKs
* email providers
* AI providers

The domain should remain as independent from infrastructure as reasonably practical.

---

# 11. Infrastructure Layer

The infrastructure layer implements technical concerns.

Examples:

```text
PostgreSQL
Redis
Email Provider
OAuth Provider
Payment Provider
Object Storage
AI Provider
External APIs
```

Infrastructure communicates with the application through explicit interfaces.

Conceptually:

```text
Application
     │
     ▼
Interface / Port
     │
     ▼
Infrastructure Adapter
     │
     ▼
External System
```

This protects the core application from provider-specific implementation details.

---

# 12. Module Architecture

Each business module should be internally cohesive.

Conceptually:

```text
module/
├── interface/
├── application/
├── domain/
└── infrastructure/
```

The concrete TypeScript module layout is defined in `06-backend-architecture.md`.

The important architectural requirement is that the layers represent different responsibilities.

---

# 13. Initial Domain Modules

The initial platform model includes:

```text
Identity
Academy
Consulting
Projects
Content
Communications
Analytics
```

Additional platform capabilities may include:

```text
Documentation
Knowledge Base
Newsletter
Notifications
Portfolio
Enterprise
Status
Security
```

These capabilities should be grouped into meaningful modules rather than creating a module for every noun in the product roadmap.

---

# 14. Identity Module

The Identity module owns identity-related capabilities.

Responsibilities include:

* authentication
* users
* organizations
* memberships
* roles
* permissions
* sessions or credentials
* account lifecycle

Conceptual ownership:

```text
Identity
├── User
├── Organization
├── Membership
├── Role
└── Permission
```

Other modules may depend on identity capabilities.

Identity should not depend on business modules such as Academy or Consulting.

---

# 15. Academy Module

The Academy module owns learning-related capabilities.

Responsibilities include:

* courses
* lessons
* enrollments
* learning progress
* learning access
* Academy-specific content
* learner workflows

Conceptually:

```text
Academy
├── Courses
├── Lessons
├── Enrollments
└── Progress
```

Academy owns its learning-domain data.

---

# 16. Consulting Module

The Consulting module owns consulting workflows.

Responsibilities may include:

* leads
* consultations
* proposals
* engagements
* client onboarding
* consulting lifecycle

Conceptually:

```text
Consulting
├── Leads
├── Consultations
├── Proposals
└── Engagements
```

The exact workflow will be refined as Frixel's consulting operations mature.

---

# 17. Projects Module

The Projects module owns project-related capabilities.

Responsibilities may include:

* projects
* project lifecycle
* deliverables
* project access
* project metadata
* client/project relationships

Conceptually:

```text
Projects
├── Projects
├── Deliverables
└── Access
```

Projects should not directly own consulting engagement logic.

Where the two domains interact, an explicit interface or event should be used.

---

# 18. Content Module

The Content module owns structured publishing capabilities.

Responsibilities may include:

* articles
* categories
* tags
* publication lifecycle
* authorship
* content metadata

Conceptually:

```text
Content
├── Articles
├── Categories
├── Tags
└── Publication
```

Documentation may share underlying publishing infrastructure while remaining a distinct product capability where appropriate.

---

# 19. Communications Module

The Communications module owns outbound communication workflows.

Responsibilities may include:

* notifications
* newsletter subscriptions
* email delivery coordination
* communication preferences
* communication events

It should not own the business event that caused a notification.

For example:

```text
Academy
   │
   └── Learner enrolled
             │
             ▼
        Application Event
             │
             ▼
     Communications
             │
             ▼
       Send Notification
```

---

# 20. Analytics Module

The Analytics module owns analytics-related processing.

Responsibilities may include:

* product events
* business metrics
* reporting
* aggregation
* analytics workflows

Analytics should not become a dependency required for core transactional correctness unless explicitly justified.

A failure in analytics should generally not prevent a user from performing unrelated core business operations.

---

# 21. Documentation and Knowledge Base

Documentation and Knowledge Base capabilities may initially live within the broader content architecture.

Conceptually:

```text
Content
├── Marketing Content
├── Articles
├── Documentation
└── Knowledge Base
```

They should become separate modules only when their:

* lifecycle
* permissions
* data model
* operational requirements
* ownership

become sufficiently distinct.

---

# 22. Module Responsibility Rule

Every module must have a clear answer to:

> What business responsibility does this module own?

If the answer is unclear, the boundary is probably incorrect.

A module should not exist merely because a particular technical category sounds useful.

---

# 23. Module Public Interface

Every module should expose an intentional interface.

Conceptually:

```text
Academy
┌───────────────────────────────┐
│ Public Interface              │
│                               │
│ enroll_learner()              │
│ get_course()                  │
│ get_learning_status()         │
└───────────────┬───────────────┘
                │
        Internal Implementation
```

Other modules should consume the public interface rather than internal implementation details.

---

# 24. Module Dependency Rules

Dependencies must be intentional.

Allowed:

```text
Academy
   ↓
Identity Public Interface
```

Potentially allowed:

```text
Consulting
   ↓
Projects Public Interface
```

Prohibited:

```text
Academy
   ↓
Consulting Internal Repository
```

and:

```text
Consulting
   ↓
Academy Internal Database Model
```

The physical monolith does not remove logical dependency boundaries.

---

# 25. Dependency Direction

The preferred direction is:

```text
Interface
    ↓
Application
    ↓
Domain
    ↑
Infrastructure
```

At the module level:

```text
Module A
    ↓
Module B Public Interface
```

At the system level:

```text
Web
 ↓
API
 ↓
Application
 ↓
Infrastructure
 ↓
External Systems
```

Dependencies should point toward stable concepts.

---

# 26. Cross-Module Communication

There are three preferred mechanisms.

## 26.1 Direct Application Interface

Use when the operation is synchronous and requires an immediate result.

```text
Consulting
    ↓
Identity Interface
    ↓
Get Organization
```

## 26.2 Domain/Application Event

Use when the consumer does not need to participate directly in the originating transaction or workflow.

```text
Academy
   ↓
Enrollment Created
   ↓
Event
   ↓
Communications
```

## 26.3 Shared Read Model

Use sparingly where a consumer genuinely requires optimized read access.

This must not become an excuse for bypassing ownership boundaries.

---

# 27. Synchronous vs Asynchronous Communication

Default to synchronous communication when:

* the caller needs an immediate result
* the operation is short-lived
* transactional consistency matters
* failure should immediately reach the caller

Consider asynchronous processing when:

* work is slow
* work can be retried
* work is non-critical to the immediate response
* external providers are involved
* processing is resource-intensive
* eventual consistency is acceptable

Do not introduce asynchronous infrastructure merely because it is available.

---

# 28. Application Events

Application events represent meaningful business occurrences.

Examples:

```text
UserRegistered
OrganizationCreated
CoursePublished
LearnerEnrolled
ConsultationRequested
ProjectCreated
ArticlePublished
NewsletterSubscribed
```

Events should describe something that happened.

They should not become generic method calls disguised as events.

---

# 29. Event Consumers

Consumers should remain isolated from the producer's internal implementation.

Example:

```text
Academy
   │
   ▼
LearnerEnrolled
   │
   ├──────────────► Communications
   │
   ├──────────────► Analytics
   │
   └──────────────► Future Integrations
```

If Analytics fails, Academy should not necessarily fail the enrollment operation.

The failure policy depends on the business importance of each consumer.

---

# 30. Event Infrastructure

The initial architecture does not require a distributed event bus.

Events may initially be handled within the application process or through a lightweight background-processing mechanism where justified.

A dedicated event infrastructure becomes appropriate when:

* event volume requires it
* independent consumers become numerous
* durability requirements justify it
* independent processing is required
* cross-service communication becomes necessary

This remains a future architectural consideration.

---

# 31. Transaction Boundaries

Transactions should normally correspond to a single business operation.

Conceptually:

```text
Use Case
   │
   ├── Validate
   ├── Apply Domain Rules
   ├── Persist Changes
   └── Commit
```

The application layer should own transaction boundaries.

A single transaction spanning unrelated domains should require justification.

---

# 32. Cross-Module Transactions

Because the system is initially a modular monolith, technical cross-module transactions are possible.

They should nevertheless be minimized.

Prefer:

```text
Domain A Transaction
       ↓
Committed Event
       ↓
Domain B Processing
```

when eventual consistency is acceptable.

Use a shared transaction when:

* correctness requires atomicity
* the operation genuinely represents one business transaction
* the consistency requirement is explicit

The goal is not to prohibit cross-module transactions.

The goal is to prevent hidden coupling through them.

---

# 33. Database Access

Modules may initially use the same PostgreSQL database.

However:

> **Shared database infrastructure does not mean shared data ownership.**

Conceptually:

```text
                    PostgreSQL
                         │
          ┌──────────────┼──────────────┐
          │              │              │
       Academy       Consulting      Projects
          │              │              │
       owns data       owns data      owns data
```

This principle is explicitly established in the existing system context.

---

# 34. Data Access Rules

A module should normally access data it owns.

For another module's data, prefer:

```text
Module A
   ↓
Module B Interface
   ↓
Module B Data
```

rather than:

```text
Module A
   ↓
Module B Tables
```

Direct cross-domain database access should require architectural justification.

---

# 35. External Integrations

External providers belong behind infrastructure boundaries.

Examples:

```text
Payment Provider
Email Provider
OAuth Provider
AI Provider
Analytics Provider
Cloud Storage
```

Preferred:

```text
Domain
  ↓
Application Interface
  ↓
Provider Adapter
  ↓
External Provider
```

This follows the existing system-context rule that external providers are dependencies and must be isolated.

---

# 36. Provider Replacement

The architecture should make provider replacement possible without rewriting business logic.

For example:

```text
                 Notification Service
                         │
                         ▼
                 Email Interface
                    /        \
                   /          \
             Provider A     Provider B
```

The domain should care about the capability.

It should not care which vendor provides it.

---

# 37. Authentication Boundary

Authentication belongs to the Identity platform capability.

The application should establish:

```text
Who is this actor?
```

before the relevant module determines:

```text
What may this actor do?
```

Authentication and authorization remain separate concerns.

This follows the system-context architecture rules.

Detailed authentication architecture will be defined separately.

---

# 38. Authorization Boundary

Authorization should occur as close as practical to the protected business operation.

For example:

```text
HTTP
 ↓
Authenticated User
 ↓
Application Use Case
 ↓
Organization Permission
 ↓
Domain Operation
```

A frontend check alone is never sufficient authorization.

---

# 39. Multi-Tenant Application Model

Where organization-based tenancy exists:

```text
User
  ↓
Membership
  ↓
Organization
  ↓
Resource
```

Every protected operation should establish the relevant organization context.

The application must not infer tenancy from untrusted client input alone.

---

# 40. Background Processing

Background processing should be introduced when synchronous execution is inappropriate.

Potential workloads include:

* email delivery
* notification delivery
* analytics processing
* long-running imports
* document processing
* scheduled maintenance
* external provider reconciliation

Conceptually:

```text
API Request
     ↓
Persist Business State
     ↓
Queue / Background Job
     ↓
Worker
     ↓
External Operation
```

The initial system should avoid introducing a queue for every asynchronous-looking task.

---

# 41. Idempotency

Retryable operations must consider idempotency.

This is especially important for:

* payments
* webhooks
* external APIs
* background jobs
* notification delivery
* provisioning

Conceptually:

```text
Request
   ↓
Idempotency Key
   ↓
Check Existing Operation
   ↓
Execute Once
   ↓
Return Stable Result
```

The exact implementation belongs in the relevant integration architecture.

---

# 42. Error Handling

Errors should be classified by responsibility.

Conceptually:

```text
Domain Error
     ↓
Application Error
     ↓
Interface Error
     ↓
HTTP Response
```

Infrastructure failures should not be exposed directly to clients.

For example, a PostgreSQL exception should not become a raw database error in an API response.

---

# 43. Failure Isolation

The architecture must account for:

* database failure
* cache failure
* external provider failure
* network failure
* timeout
* retry
* partial failure
* deployment failure

The existing architecture explicitly requires these failure modes to be considered.

A dependency failure should not automatically corrupt application state.

---

# 44. Redis Boundary

Redis is optional infrastructure.

Potential uses include:

* caching
* rate limiting
* short-lived state
* background-job coordination
* distributed locks where justified

Redis is not authoritative business storage.

If Redis becomes unavailable, the application should have an explicit degradation strategy for each feature using it.

The architecture overview establishes this exact role for Redis.

---

# 45. Caching Rule

Cache only data for which stale or unavailable cache state has an understood consequence.

Preferred:

```text
Request
  ↓
Cache
  ↓
Miss
  ↓
PostgreSQL
  ↓
Populate Cache
```

The database remains authoritative.

Caching should be introduced after identifying a meaningful performance or cost problem.

---

# 46. Application Configuration

Application configuration should be centralized and validated.

Configuration includes:

* environment
* database connection
* Redis connection
* external provider configuration
* security settings
* feature configuration
* operational limits

Configuration should not be scattered throughout modules.

Secrets must never be hardcoded.

---

# 47. Feature Flags

Feature flags may be used where controlled rollout is valuable.

Appropriate use cases include:

* gradual feature rollout
* beta features
* operational kill switches
* controlled migrations
* experiments

Feature flags should not become permanent substitutes for architecture.

Every long-lived flag should have an owner and removal plan.

---

# 48. Observability Boundary

Application architecture must expose enough information for production diagnosis.

At minimum, important operations should be capable of producing:

```text
Structured Logs
Metrics
Request Correlation
Health Information
```

Tracing may be introduced where distributed or complex workflows justify it.

Observability is an architectural concern, not merely an operations concern.

---

# 49. Auditability

Security-sensitive and business-critical actions should be auditable where appropriate.

Potential examples:

```text
Login
Permission Change
Organization Membership Change
Administrative Action
Payment State Change
Project Access Change
Content Publication
```

Audit logging should distinguish between:

* application logs
* security audit events
* business events

These are not interchangeable.

---

# 50. Module Ownership

Each module must have an explicit owner.

Ownership includes:

* code
* business rules
* data
* interfaces
* tests
* documentation
* operational behavior

A module should not be considered complete if nobody is responsible for maintaining it.

---

# 51. Module Maturity

A module should mature through stages:

```text
Concept
  ↓
Initial Implementation
  ↓
Stable Boundary
  ↓
Documented Interface
  ↓
Operational Ownership
  ↓
Measured Usage
  ↓
Potential Extraction
```

Extraction should come only after the module has demonstrated a real need for independence.

---

# 52. Service Extraction Criteria

A module may become a separate service when evidence indicates:

* independent scaling requirements
* independent deployment requirements
* distinct availability requirements
* fault-isolation requirements
* different operational requirements
* independent team ownership
* meaningful performance isolation

The architecture overview explicitly defines this **"monolith first, extraction when justified"** strategy.

---

# 53. Extraction Boundary

When a module is extracted:

```text
Before

NestJS
 ├── Academy
 ├── Consulting
 └── Projects
```

may evolve into:

```text
After

Platform
 ├── Academy
 ├── Consulting
 └── Projects Service
```

The extraction should preserve:

* domain ownership
* API contracts
* data ownership
* authentication
* authorization
* observability
* operational responsibility

The service boundary should emerge from an existing logical boundary.

---

# 54. Anti-Corruption Boundaries

When two domains have significantly different models, do not force them to share the same domain objects.

Instead:

```text
Domain A Model
      ↓
Translation Boundary
      ↓
Domain B Model
```

This prevents one domain's internal concepts from leaking into another.

---

# 55. Shared Domain Models

Shared models should be used cautiously.

Do not create a global domain model such as:

```text
packages/domain/
└── everything
```

simply to avoid duplication.

Duplication is sometimes preferable to coupling.

Shared abstractions should represent genuinely shared concepts.

---

# 56. Application-Level Orchestration

Complex workflows should have explicit application-level orchestration.

For example:

```text
Create Consulting Engagement
        │
        ├── Validate Organization
        ├── Create Engagement
        ├── Assign Project
        ├── Emit EngagementCreated
        └── Schedule Notifications
```

The orchestration should remain visible.

Avoid hiding significant workflows behind implicit framework callbacks.

---

# 57. Domain Events vs Application Events

Domain events represent meaningful domain occurrences.

Application events may represent workflow-level occurrences.

The distinction should remain practical rather than academic.

The key requirement is that events:

* have clear ownership
* have defined consumers
* have known failure semantics
* do not secretly create synchronous coupling

---

# 58. API Boundary

The API is the public application interface.

The API layer should not expose internal architecture.

For example, consumers should see:

```text
POST /consultations
```

rather than implementation details such as:

```text
POST /consulting/repositories/create-consultation
```

Public APIs should express capabilities, not internal code organization.

API standards will be defined in the API architecture documentation.

---

# 59. Frontend Boundary

The Next.js application consumes backend capabilities through API contracts.

The frontend should not:

* access PostgreSQL directly
* depend on backend internal modules
* depend on backend filesystem structure
* reproduce authorization logic as the authoritative control

Conceptually:

```text
Next.js
   ↓
API Contract
   ↓
NestJS
   ↓
Application Modules
```

---

# 60. Internal vs External APIs

Not every application interface must be public.

Frixel should distinguish between:

```text
Public API
Internal API
Module Interface
Infrastructure Interface
```

The compatibility requirements differ.

A public API requires stronger stability guarantees than an internal module interface.

---

# 61. Application Lifecycle

A request should generally move through the application as:

```text
Client
  ↓
HTTP Interface
  ↓
Authentication
  ↓
Authorization
  ↓
Application Use Case
  ↓
Domain Logic
  ↓
Persistence / External Operation
  ↓
Application Result
  ↓
HTTP Response
```

This provides a predictable execution model.

---

# 62. Example: Academy Enrollment

Conceptually:

```text
Learner
   │
   ▼
POST /enrollments
   │
   ▼
API Layer
   │
   ▼
Authentication
   │
   ▼
Authorization
   │
   ▼
Enroll Learner Use Case
   │
   ├── Validate Course
   ├── Validate Eligibility
   ├── Apply Enrollment Rules
   ├── Persist Enrollment
   │
   └── Emit LearnerEnrolled
             │
             ├── Communications
             └── Analytics
```

The exact API and database design are outside this document.

---

# 63. Example: Consulting Request

Conceptually:

```text
Client
   │
   ▼
Consultation Request
   │
   ▼
API
   │
   ▼
Consulting Use Case
   │
   ├── Validate Request
   ├── Create Lead / Consultation
   ├── Persist State
   └── Emit ConsultationRequested
              │
              ├── Communications
              └── Analytics
```

The consulting domain owns the business operation.

Communications and Analytics consume the resulting events.

---

# 64. Application Boundary Rules

The following rules are mandatory defaults:

### Rule 1

Applications own their runtime behavior.

### Rule 2

Modules own their business capabilities.

### Rule 3

Domains own their business data.

### Rule 4

Infrastructure implements technical capabilities.

### Rule 5

Modules communicate through explicit interfaces.

### Rule 6

External providers are isolated behind adapters.

### Rule 7

The API does not expose internal implementation details.

### Rule 8

PostgreSQL remains the system of record.

### Rule 9

Redis is not authoritative business storage.

### Rule 10

Service extraction requires evidence.

---

# 65. What This Architecture Optimizes For

The application architecture optimizes for:

```text
Clarity
   +
Maintainability
   +
Developer Productivity
   +
Security
   +
Operational Simplicity
   +
Controlled Evolution
```

These priorities are consistent with the existing architecture foundation.

---

# 66. What This Architecture Does Not Optimize For

The initial architecture does not optimize for:

* maximum theoretical scale
* maximum service independence
* minimum lines of code
* technology novelty
* distributed-system sophistication

Frixel intentionally avoids complexity without demonstrated requirements.

---

# 67. Current Decisions

| Area                 | Decision                      |
| -------------------- | ----------------------------- |
| Backend              | NestJS                        |
| Backend architecture | Modular monolith              |
| Domain organization  | Feature/domain-oriented       |
| Architectural style  | Clean Architecture principles |
| Database             | PostgreSQL                    |
| Cache                | Redis where justified         |
| API                  | REST                          |
| External providers   | Adapter-isolated              |
| Transactions         | Application/use-case boundary |
| Events               | Introduced where justified    |
| Background work      | Introduced where justified    |
| Service extraction   | Requirement-driven            |
| Frontend             | Next.js                       |
| Repository           | Monorepo                      |

These decisions extend the existing architecture baseline.

---

# 68. Future Considerations

The following remain intentionally open:

* dedicated message broker
* event streaming
* independent service deployment
* distributed transactions
* service-specific databases
* API gateway
* service mesh
* independent frontend applications
* advanced workflow orchestration
* multi-region architecture

None should be introduced solely because they are common at larger technology companies.

---

# 69. Architecture Review Triggers

The application architecture should be reviewed when:

* a module becomes operationally independent
* a module requires independent scaling
* deployment frequency becomes a bottleneck
* database contention becomes significant
* cross-module dependencies become difficult to manage
* background workloads become substantial
* external integrations become operationally complex
* the engineering organization grows significantly
* new products introduce fundamentally different requirements

Architecture should evolve in response to evidence.

---

# 70. Application Architecture Checklist

Before adding a significant capability, engineers should be able to answer:

```text
□ Which application owns this capability?

□ Which module owns the business responsibility?

□ Which domain owns the data?

□ Which layer should contain the logic?

□ What dependencies are required?

□ Is the dependency synchronous or asynchronous?

□ Does this require a new external provider?

□ How will failures behave?

□ How will the operation be observed?

□ How will it be tested?

□ Does it introduce cross-module coupling?

□ Does it require a new shared package?

□ Is the capability genuinely reusable?

□ Does this change require an ADR?
```

---

# 71. Final Architectural Principle

The Frixel application architecture is built around one central idea:

> **A single deployment does not require a single undifferentiated system.**

The platform should remain simple to deploy while being disciplined internally.

```text
One Runtime
     ↓
Strong Boundaries
     ↓
Independent Domains
     ↓
Explicit Interfaces
     ↓
Controlled Dependencies
     ↓
Measured Evolution
```

This gives Frixel the simplicity of a monolith today while preserving credible paths toward independent services tomorrow.

---

# 72. Next Document

The next architecture document is:

```text
06-backend-architecture.md
```

It will move from the application-level model into the concrete **NestJS backend architecture**, defining:

* NestJS project structure
* module structure
* controllers
* DTOs
* use cases
* domain objects
* repositories
* services
* dependency injection
* PostgreSQL access
* transactions
* migrations
* Redis integration
* background jobs
* error handling
* testing boundaries
* backend conventions
