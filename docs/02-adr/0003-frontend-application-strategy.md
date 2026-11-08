# ADR-0003: Frontend Application Strategy

**Status:** Accepted
**Date:** 2026-10-05
**Amended:** 2026-11-08: backend references updated from FastAPI to NestJS per [ADR-0011](0011-backend-framework-nestjs.md). The decision itself is unchanged.

## Context

Frixel Labs is being designed to support multiple business capabilities, including engineering services, consultancy, the Developer Academy, content, and future software products.

The frontend therefore needs to support different user experiences without prematurely creating multiple independently deployed web applications.

The architecture requires:

* A modern web application framework.
* Clear separation between frontend concerns and backend services.
* A structure that can support multiple product areas.
* Consistent navigation, layouts, accessibility, and design-system usage.
* Independent frontend deployment from the backend.
* A path toward additional portals or applications when there is a genuine requirement for them.

Creating a separate frontend application for every business area from the beginning would introduce unnecessary deployment, configuration, dependency, authentication, and operational complexity.

At the same time, placing every future experience into an unstructured single-page application would make boundaries difficult to maintain.

## Decision

Frixel Labs will initially use **one primary Next.js web application** as the main frontend application.

The application will use the Next.js App Router and will be structured around explicit routes, layouts, features, and domain boundaries.

The frontend will remain independently deployable from the backend while communicating with backend services through explicit API contracts.

The initial model is:

```text
                         Web Browser
                              │
                              ▼
                    ┌──────────────────┐
                    │  Next.js Web App  │
                    │                  │
                    │ Routes / Layouts │
                    │ Features         │
                    │ UI / Design      │
                    └────────┬─────────┘
                             │
                         HTTPS / API
                             │
                             ▼
                    ┌──────────────────┐
                    │   NestJS API    │
                    └──────────────────┘
```

### One primary application

Frixel Labs will not create separate frontend applications for Consultancy, Academy, Content, or other business areas solely because they represent different domains.

Instead, these experiences will initially exist within the primary Next.js application through explicit route and feature boundaries.

For example:

```text
app/
├── academy/
├── consultancy/
├── content/
├── account/
└── ...
```

The exact route structure may evolve with the product, but the architectural principle remains the same: **one primary frontend application with explicit internal boundaries**.

### Server-first rendering

Next.js Server Components will be the default.

Client Components will be introduced only where browser-side interactivity, local state, browser APIs, or other client-specific behavior requires them.

This keeps the frontend server-first while avoiding unnecessary client-side JavaScript.

### Backend boundary

The frontend will not access PostgreSQL or other backend infrastructure directly.

The backend remains responsible for:

* Business rules.
* Authorization.
* Data validation.
* Transaction boundaries.
* Persistence.
* External integrations.
* Security-sensitive operations.

The frontend consumes explicit backend APIs.

The initial API boundary follows the established versioning strategy:

```text
Next.js
   │
   ▼
/api/v1
   │
   ▼
NestJS
   │
   ▼
Application / Domain / Data layers
```

### Design-system boundary

The frontend will use a shared design system and reusable UI primitives where appropriate.

Shared UI components should represent genuine reusable interface patterns rather than becoming a dumping ground for unrelated application logic.

Business-specific behavior remains within the feature or domain that owns it.

### State management

Global client-side state will not be introduced by default.

Server-provided data, URL state, component state, and form state should be used where they are sufficient.

A global state solution should only be introduced when a demonstrated application requirement cannot be addressed effectively through simpler mechanisms.

### Future frontend applications

The decision does not prohibit multiple frontend applications.

A new frontend application may be introduced when there is a clear reason such as:

* A substantially independent product.
* A materially different user population.
* Independent deployment requirements.
* Independent security boundaries.
* Significantly different performance requirements.
* Organizational ownership requiring separation.
* A frontend that has become sufficiently large or independent that maintaining it inside the primary application creates measurable problems.

Such a split should be an explicit architectural decision rather than an automatic consequence of adding a new business capability.

## Alternatives Considered

### 1. Multiple Next.js applications from the beginning

Rejected as the default.

Separate applications for each major business area would increase:

* Deployment complexity.
* Configuration overhead.
* Dependency management.
* Authentication coordination.
* Shared UI maintenance.
* Infrastructure requirements.
* Operational overhead.

There is currently insufficient justification for these additional boundaries.

### 2. One completely unstructured frontend

Rejected.

A single application without explicit feature, route, and domain boundaries would allow coupling to grow over time.

The decision therefore combines a single deployment boundary with internal architectural boundaries.

### 3. Micro-frontends

Rejected for the initial architecture.

Micro-frontends introduce additional complexity around:

* Application composition.
* Shared dependencies.
* Deployment coordination.
* Routing.
* Authentication.
* Performance.
* Observability.
* Design-system consistency.

There is currently no demonstrated requirement for this model.

### 4. Separate frontend and backend repositories

Rejected as the default repository strategy.

The frontend remains independently deployable, but it is part of the Frixel Labs monorepo established by ADR-0001.

Repository boundaries and deployment boundaries are separate decisions.

## Consequences

### Positive

* One primary frontend to develop and operate.
* Lower deployment complexity.
* Consistent user experience.
* Centralized design-system management.
* Easier cross-feature changes.
* Clear backend/frontend separation.
* Server-first rendering by default.
* Straightforward local development.
* Reduced infrastructure overhead.
* Future applications can still be introduced when justified.

### Negative

* The primary frontend may become large as Frixel Labs expands.
* Internal boundaries require discipline.
* Features with substantially different requirements initially share the same application.
* A frontend deployment affects the primary web application as a whole.

### Neutral

The decision establishes one **primary frontend application**, not one frontend architecture for every future Frixel Labs product.

Future products may have independent frontends when their requirements justify them.

## Architectural Impact

This decision establishes the initial frontend application boundary.

It affects:

* Next.js application structure.
* Route and layout organization.
* Component architecture.
* Design-system strategy.
* API integration.
* Authentication and authorization boundaries.
* Frontend deployment.
* Frontend observability.
* Testing.
* Future product separation.

The frontend remains independently deployable from the backend while residing within the monorepo.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/04-monorepo-architecture.md`
* `docs/01-architecture/05-application-architecture.md`
* `docs/01-architecture/07-frontend-architecture.md`
* `docs/01-architecture/06-backend-architecture.md`

## Related ADRs

* ADR-0001: Monorepo
* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0006: Authentication and Authorization Model
* ADR-0007: API Versioning

## Review Conditions

This decision should be reconsidered if:

* The primary frontend becomes materially difficult to maintain.
* A product requires independent deployment.
* Security boundaries require frontend isolation.
* A separate user population requires a substantially different application.
* Independent scaling or performance requirements emerge.
* Organizational ownership requires application-level separation.
* The cost of maintaining a single frontend becomes materially greater than the cost of separation.

Any change should be documented through a new ADR.

## Decision Summary

Frixel Labs will begin with **one primary Next.js web application**.

The application will maintain explicit route, feature, and domain boundaries while remaining independently deployable from the backend.

Additional frontend applications may be introduced later when there is a demonstrated architectural, operational, security, or organizational reason to create them.

> **Start with one coherent frontend; introduce application boundaries only when the product requires them.**
