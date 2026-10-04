# Frixel Labs - Architecture Overview

**Document ID:** FRX-ARCH-001
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Company-wide technical architecture
**Last Updated:** August 2026

---

# 1. Purpose

This document defines the high-level technical architecture of Frixel Labs.

It translates the company's strategic direction into a technical model that can support:

* engineering services
* consulting
* the Frixel Academy
* technical content
* documentation
* developer experiences
* customer experiences
* future SaaS products
* future AI products
* future infrastructure products

The architecture is intentionally designed to support **growth without requiring premature distributed-system complexity**.

---

# 2. Architectural Objective

Frixel's architecture should allow the company to:

1. Build and operate production-quality software.
2. Deliver software and consulting projects efficiently.
3. Operate the Academy as a first-class capability.
4. Maintain a coherent developer and customer experience.
5. Reuse engineering capabilities across products.
6. Introduce new products without destabilizing existing systems.
7. Extract independently scalable components when justified.
8. Maintain strong security and operational visibility.
9. Keep the engineering organization productive as it grows.

The architecture should optimize for:

```text
Clarity
+
Maintainability
+
Security
+
Reliability
+
Developer Productivity
+
Controlled Evolution
```

rather than theoretical scalability.

---

# 3. Architectural Philosophy

Frixel's architecture follows a simple principle:

> **Start simple, establish boundaries early, and introduce complexity only when the system has earned it.**

This means:

```text
Modular Monolith
        ↓
Strong Domain Boundaries
        ↓
Clear Interfaces
        ↓
Observable System
        ↓
Independent Scaling Where Necessary
        ↓
Service Extraction Where Justified
```

Microservices are therefore not the starting architecture.

They remain an available evolution path.

---

# 4. System Landscape

Frixel should be understood as an ecosystem rather than a single website.

At a high level:

```text
                              Frixel Labs
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
          ▼                        ▼                        ▼
      Public Web              Academy                 Portals
          │                        │                        │
          │                        │              ┌─────────┴─────────┐
          │                        │              │                   │
          │                        │          Customer Portal    Developer Portal
          │                        │
          └────────────────────────┼────────────────────────┘
                                   │
                                   ▼
                            Frixel Platform
                                   │
                 ┌─────────────────┼─────────────────┐
                 │                 │                 │
                 ▼                 ▼                 ▼
              Identity          Content           Business
                 │                 │                 │
                 └─────────────────┼─────────────────┘
                                   │
                                   ▼
                              Data Layer
                                   │
                              PostgreSQL
```

This is a logical model.

It does not imply that every component is currently a separate deployable application.

---

# 5. Current Architecture

The initial Frixel platform should favor a small number of deployable systems.

Conceptually:

```text
                         Internet
                            │
                            ▼
                     ┌──────────────┐
                     │   Next.js    │
                     │  Web App     │
                     └──────┬───────┘
                            │
                         HTTPS
                            │
                            ▼
                     ┌──────────────┐
                     │   FastAPI    │
                     │     API      │
                     │              │
                     │ Modular      │
                     │ Monolith     │
                     └──────┬───────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
         PostgreSQL       Redis       External APIs
```

The exact infrastructure topology will be defined in the infrastructure architecture document.

---

# 6. Primary Architectural Components

The initial architecture consists of the following major components.

## 6.1 Web Application

Responsible for:

* public website
* service information
* company information
* content
* documentation
* Academy experience
* customer-facing experiences
* developer-facing experiences

Initial direction:

**Next.js**

---

## 6.2 Platform API

Responsible for:

* authentication
* users
* organizations
* Academy operations
* consulting workflows
* projects
* content
* notifications
* customer experiences
* developer experiences

Initial direction:

**FastAPI modular monolith**

---

## 6.3 Primary Database

Responsible for durable application state.

Initial direction:

**PostgreSQL**

The database is not treated as a generic shared data store.

Domain ownership rules will determine which module owns each dataset.

---

## 6.4 Cache / Ephemeral Infrastructure

Used only where justified.

Potential responsibilities:

* caching
* rate limiting
* short-lived state
* background-job coordination
* distributed locks where required

Initial technology direction:

**Redis**

Redis is not a source of truth for business-critical data.

---

## 6.5 External Services

Frixel will inevitably depend on external systems.

Examples include:

* payment providers
* email providers
* OAuth identity providers
* analytics providers
* cloud infrastructure
* monitoring services
* AI providers

External integrations must be isolated behind explicit infrastructure boundaries.

---

# 7. Domain Architecture

The backend should be organized around business capabilities rather than technical layers alone.

Initial conceptual domains:

```text
Platform
│
├── Identity
│   ├── Authentication
│   ├── Users
│   ├── Organizations
│   ├── Roles
│   └── Permissions
│
├── Academy
│   ├── Courses
│   ├── Lessons
│   ├── Enrollments
│   └── Progress
│
├── Consulting
│   ├── Leads
│   ├── Consultations
│   ├── Proposals
│   └── Engagements
│
├── Projects
│   ├── Projects
│   ├── Deliverables
│   └── Project Access
│
├── Content
│   ├── Articles
│   ├── Documentation
│   ├── Categories
│   └── Tags
│
├── Communications
│   ├── Newsletter
│   ├── Notifications
│   └── Messaging
│
└── Analytics
    ├── Product Events
    ├── Business Metrics
    └── Reporting
```

These are logical domains.

They should not automatically become separate services.

---

# 8. Modular Monolith

The primary backend architecture is a modular monolith.

This means:

* one primary backend deployment
* clear internal modules
* controlled dependencies
* explicit domain boundaries
* independent module ownership
* shared infrastructure where appropriate

Conceptually:

```text
                 FastAPI Application
                         │
       ┌─────────────────┼─────────────────┐
       │                 │                 │
       ▼                 ▼                 ▼
    Identity           Academy         Consulting
       │                 │                 │
       ├─────────────────┼─────────────────┤
       │                 │                 │
       ▼                 ▼                 ▼
    Content           Projects       Communications
                         │
                         ▼
                     Analytics
```

The application is deployed together, but the internal architecture should prevent unrestricted coupling.

---

# 9. Why a Modular Monolith

A modular monolith provides a strong balance between simplicity and architectural discipline.

### Advantages

* simpler deployment
* simpler local development
* simpler debugging
* simpler transactions
* lower infrastructure overhead
* faster initial development
* easier integration testing
* fewer distributed-system failure modes

### Costs

* modules share a runtime
* modules can become coupled if boundaries are poorly enforced
* independent scaling is limited
* deployments affect the entire application

These costs are acceptable at Frixel's current maturity.

---

# 10. Service Extraction Strategy

Modules may eventually become independent services.

Extraction should require evidence.

Potential extraction signals include:

* independent scaling requirements
* independent deployment requirements
* strong domain ownership
* distinct operational requirements
* different availability requirements
* significant performance isolation requirements
* independent team ownership
* meaningful fault-isolation requirements

The expected evolution is:

```text
Module
  ↓
Well-defined module
  ↓
Stable interface
  ↓
Operational pressure
  ↓
Service extraction
```

Not:

```text
New feature
  ↓
New microservice
```

---

# 11. Application Layering

Within a backend module, responsibilities should remain separated.

The conceptual structure is:

```text
                    API / Interface
                          │
                          ▼
                   Application Layer
                          │
                          ▼
                     Domain Layer
                          ▲
                          │
                   Infrastructure
```

### Interface Layer

Responsible for:

* HTTP
* request parsing
* authentication context
* response serialization

### Application Layer

Responsible for:

* use cases
* orchestration
* transaction boundaries
* application workflows

### Domain Layer

Responsible for:

* business rules
* domain concepts
* invariants

### Infrastructure Layer

Responsible for:

* PostgreSQL access
* external APIs
* Redis
* email
* storage
* other technical concerns

The exact implementation rules are defined in `06-backend-architecture.md`.

---

# 12. Frontend Architecture Direction

The initial frontend direction is a **primary Next.js application**.

The application should organize experiences around routes and domains rather than immediately creating multiple independently deployed applications.

Conceptually:

```text
Next.js
│
├── Public
│   ├── Home
│   ├── Services
│   ├── Products
│   ├── Company
│   └── Resources
│
├── Academy
│   ├── Courses
│   ├── Lessons
│   └── Learning
│
├── Customer
│   ├── Dashboard
│   ├── Projects
│   └── Engagements
│
└── Developer
    ├── Dashboard
    ├── API
    └── Documentation
```

This does not prevent future extraction into independently deployed applications.

---

# 13. API Architecture

The web application communicates with the backend through explicit APIs.

```text
Next.js
   │
   │ HTTPS
   ▼
FastAPI
   │
   ├── Authentication
   ├── Business Operations
   ├── Content
   └── Platform Capabilities
```

The API should remain independent of the frontend implementation.

This allows future clients such as:

* mobile applications
* CLI tools
* external integrations
* partner applications
* developer tools

to consume the same platform capabilities.

---

# 14. Data Architecture Direction

PostgreSQL is the initial system of record.

The conceptual relationship is:

```text
                  PostgreSQL
                       │
        ┌──────────────┼──────────────┐
        │              │              │
     Identity        Academy       Business
        │              │              │
        └──────────────┼──────────────┘
                       │
                    Content
```

The database schema should reflect domain boundaries.

The following rule applies:

> A module owns its data; other modules interact through explicit interfaces.

Cross-domain queries should be deliberate and reviewed rather than becoming an implicit dependency mechanism.

---

# 15. Authentication and Identity

Identity is considered a platform capability rather than a feature belonging to one business domain.

Conceptually:

```text
                    Identity
                       │
        ┌──────────────┼──────────────┐
        │              │              │
      Users       Organizations    Permissions
        │              │              │
        └──────────────┼──────────────┘
                       │
               Platform Applications
```

The initial system should support the foundations required for:

* authentication
* sessions/tokens
* roles
* permissions
* organizations

Future capabilities may include:

* OAuth
* MFA
* passwordless authentication
* SSO
* API keys
* developer tokens

These should be introduced according to actual requirements.

---

# 16. External Integration Architecture

External services must not leak deeply into domain logic.

Preferred model:

```text
Domain
  │
  ▼
Application Interface
  │
  ▼
Infrastructure Adapter
  │
  ▼
External Provider
```

For example:

```text
Consulting
    │
    ▼
Notification Interface
    │
    ▼
Email Adapter
    │
    ▼
Email Provider
```

This reduces vendor coupling and improves testability.

---

# 17. Event Architecture

Events may be used for meaningful cross-module interactions.

Example:

```text
Academy
   │
   │ CourseCompleted
   ▼
Event Handler
   │
   ├── Analytics
   ├── Notification
   └── Achievement
```

Events should not replace ordinary function calls unnecessarily.

Use synchronous interaction when:

* the result is immediately required
* consistency is important
* the workflow is simple

Use asynchronous events when:

* work can happen independently
* eventual consistency is acceptable
* the producer should not depend on consumer completion
* workload characteristics justify asynchronous processing

---

# 18. Security Architecture

Security is a cross-cutting architectural concern.

Security boundaries exist at:

```text
Internet
   │
   ▼
Web Application
   │
   ▼
API
   │
   ▼
Application Modules
   │
   ▼
Database
```

Each boundary should have appropriate controls.

The architecture must account for:

* authentication
* authorization
* input validation
* secrets
* encryption
* rate limiting
* auditability
* dependency security
* infrastructure security

Detailed controls are defined in `10-security-architecture.md` and `05-security/`.

---

# 19. Observability Architecture

Every production component should be observable.

At minimum:

```text
Application
    │
    ├── Structured Logs
    ├── Metrics
    ├── Errors
    └── Health Signals
```

As the system grows:

```text
Application
    │
    ├── Logs
    ├── Metrics
    ├── Distributed Traces
    ├── Audit Events
    └── Alerts
```

Observability is considered part of the architecture, not an operational afterthought.

---

# 20. Deployment Model

The initial deployment model should favor a small number of independently understandable components.

Conceptually:

```text
                    GitHub
                       │
                       ▼
                   CI Pipeline
                       │
                       ▼
                Container Images
                       │
          ┌────────────┴────────────┐
          ▼                         ▼
       Web App                    API
          │                         │
          │                    ┌────┴────┐
          │                    ▼         ▼
          │               PostgreSQL   Redis
          │
          └─────────────── HTTPS ───────────────┘
```

Exact infrastructure choices belong in `09-infrastructure-architecture.md`.

---

# 21. Environments

Frixel should maintain clear environment boundaries.

```text
Development
     ↓
Staging
     ↓
Production
```

### Development

Optimized for engineering productivity.

### Staging

Optimized for integration and release validation.

### Production

Optimized for reliability, security, observability, and customer use.

Production credentials and production data must never be casually reused in development.

---

# 22. Scalability Strategy

Frixel should scale in stages.

### Stage 1

```text
Single Application
+
PostgreSQL
+
Optional Redis
```

### Stage 2

```text
Horizontally Scaled Application
+
Managed PostgreSQL
+
Redis
+
Background Workers
```

### Stage 3

```text
Modular Platform
+
Independent Workers
+
Independent High-load Components
```

### Stage 4

```text
Selective Service Extraction
+
Independent Scaling
+
Stronger Event Infrastructure
```

Scaling decisions should follow measured bottlenecks.

---

# 23. Reliability Strategy

Reliability should be built into the architecture.

Systems should explicitly account for:

* timeouts
* retries
* idempotency
* graceful degradation
* dependency failure
* database failure
* cache failure
* deployment failure
* partial failure

A dependency being unavailable should not automatically corrupt application state.

Detailed reliability patterns belong in the relevant engineering and infrastructure documents.

---

# 24. Architecture Constraints

The following constraints apply to the initial architecture.

### Constraint 1 - Avoid Premature Microservices

Microservices require operational maturity that is not currently justified.

### Constraint 2 - PostgreSQL Is the Primary Source of Truth

Other stores must not silently become authoritative for business data.

### Constraint 3 - Modules Must Have Boundaries

The modular monolith must not become an unrestricted shared-codebase monolith.

### Constraint 4 - External Providers Are Replaceable

Provider-specific logic should remain isolated.

### Constraint 5 - Security Is Cross-Cutting

Security cannot be delegated to a single component.

### Constraint 6 - Production Requirements Apply Early

Testing, observability, migrations, and deployment should be considered during design rather than added after implementation.

---

# 25. Current Decisions

The current architectural direction is:

| Area                     | Decision                                      |
| ------------------------ | --------------------------------------------- |
| Repository               | Monorepo                                      |
| Primary frontend         | Next.js                                       |
| Primary backend          | FastAPI                                       |
| Backend style            | Modular monolith                              |
| Domain organization      | Feature/domain-oriented                       |
| Architectural principles | Clean Architecture                            |
| Primary API style        | REST                                          |
| Primary database         | PostgreSQL                                    |
| Cache                    | Redis where justified                         |
| Containerization         | Docker                                        |
| CI/CD                    | GitHub Actions                                |
| Infrastructure           | Infrastructure as Code as maturity requires   |
| Observability            | Structured logs, metrics, tracing as required |
| Service architecture     | Monolith first, extraction when justified     |

These decisions are subject to formal ADRs where appropriate.

---

# 26. Future Considerations

The architecture should remain capable of supporting:

* multiple frontend applications
* mobile clients
* public developer APIs
* API SDKs
* event-driven infrastructure
* independently deployed services
* AI workloads
* SaaS products
* infrastructure products
* multi-tenant systems
* enterprise SSO
* advanced analytics

These capabilities are **architectural considerations, not current implementation requirements**.

---

# 27. Architectural Evolution

Frixel should evolve from:

```text
                Initial Platform

          Next.js + FastAPI
                  │
                  ▼
          Modular Monolith
                  │
                  ▼
        Strong Domain Boundaries
                  │
                  ▼
         Measured Growth Pressure
                  │
          ┌───────┴────────┐
          ▼                ▼
   Independent Worker   Service
          │            Extraction
          └───────┬────────┘
                  ▼
          Distributed Platform
```

The architecture therefore supports evolution without requiring it.

---

# 28. Architecture Decision Boundaries

The following decisions require dedicated ADRs:

* monorepo adoption
* modular monolith adoption
* frontend application strategy
* backend architecture
* PostgreSQL as system of record
* authentication model
* API versioning
* event architecture
* service extraction criteria
* infrastructure strategy

An architecture document describes the resulting model.

The ADR explains why the decision was made.

---

# 29. What This Architecture Optimizes For

The architecture intentionally optimizes for:

### Developer Productivity

Engineers should be able to understand and modify the system without excessive infrastructure overhead.

### Maintainability

Code and infrastructure should remain understandable as the organization grows.

### Product Flexibility

New Frixel initiatives should be possible without redesigning the entire platform.

### Operational Simplicity

The number of moving parts should remain proportional to actual requirements.

### Security

Security boundaries should be explicit and enforceable.

### Evolution

The architecture should support future growth without forcing future complexity today.

---

# 30. What This Architecture Does Not Promise

This architecture does not promise:

* infinite scalability
* zero downtime
* immediate global distribution
* microservice independence
* multi-region deployment
* infrastructure products
* complete event-driven architecture

Those capabilities may become appropriate later.

They must be earned through actual requirements.

---

# 31. Architectural Success Criteria

The architecture is successful if an engineer can:

1. Identify where a new capability belongs.
2. Identify which module owns a business responsibility.
3. Determine which data belongs to which domain.
4. Understand how frontend and backend communicate.
5. Understand where external integrations belong.
6. Understand how the system is deployed.
7. Understand how failures are isolated.
8. Understand where architectural decisions are recorded.
9. Add functionality without creating uncontrolled coupling.
10. Explain how the system can evolve as Frixel grows.

---

# 32. Next Architecture Documents

The next documents progressively turn this model into an implementable architecture:

```text
01-architecture-overview.md
        │
        ▼
02-system-context.md
        │
        ▼
03-architecture-principles.md
        │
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
        │
        ▼
10-security-architecture.md
        │
        ▼
11-observability-architecture.md
```

The next document is:

**`02-system-context.md`**

It will identify the actors, external systems, Frixel applications, trust boundaries, and major interactions before we define the internal architecture in greater detail.
