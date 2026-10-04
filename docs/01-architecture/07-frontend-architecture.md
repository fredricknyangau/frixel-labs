# Frixel Labs - Frontend Architecture

**Document:** `docs/01-architecture/07-frontend-architecture.md`
**Status:** Proposed / Canonical Architecture
**Version:** 1.0
**Last Updated:** September 2026
**Owner:** Frixel Labs Engineering
**Scope:** Web frontend architecture

---

## 1. Purpose

This document defines the frontend architecture for Frixel Labs.

It establishes how Frixel's web applications are structured, how frontend responsibilities are separated from backend responsibilities, how rendering and data-fetching strategies are selected, and how the frontend can evolve from the initial company platform into future customer, developer, and product experiences.

The architecture is intentionally designed around Frixel's current business:

1. Engineering company
2. Technical consultancy
3. Developer Academy

Future infrastructure products, SaaS products, customer portals, developer platforms, and other product experiences must be able to evolve from this foundation without forcing premature application fragmentation.

---

# 2. Architectural Position

Frixel's frontend is a **separate web application layer** within the monorepo.

The frontend is responsible for:

* user-facing presentation;
* navigation;
* content presentation;
* interaction;
* form experiences;
* client-side state where required;
* accessibility;
* SEO;
* frontend validation;
* authentication presentation;
* API consumption;
* loading and error states;
* analytics instrumentation;
* responsive behavior.

The backend remains responsible for:

* business rules;
* authorization;
* persistence;
* transactional integrity;
* domain workflows;
* integrations;
* sensitive computation;
* auditability;
* background processing;
* API contracts.

The frontend must never become the source of truth for business authorization or critical business logic.

---

# 3. Current Architectural Decision

## Decision

Frixel will initially operate **one primary Next.js web application** rather than multiple independently deployed frontend applications.

The application will use clear route, feature, and layout boundaries so that future experiences can be separated when there is a demonstrated architectural or organizational need.

Conceptually:

```text
Frixel Web Application
│
├── Public Website
│   ├── Home
│   ├── Services
│   ├── Work
│   ├── About
│   ├── Contact
│   └── Consultation
│
├── Academy
│   ├── Programs
│   ├── Learning
│   ├── Applications
│   └── Student Experience
│
├── Documentation
│   ├── Engineering Docs
│   ├── Guides
│   └── Blog / Articles
│
└── Authenticated Experiences
    ├── Customer Portal       [future]
    ├── Developer Portal      [future]
    └── Product Interfaces    [future]
```

The existence of these boundaries does **not** imply that every area must exist in the first release.

---

# 4. Why a Single Application Initially

Multiple frontend applications introduce additional:

* deployment pipelines;
* authentication coordination;
* shared dependency management;
* domain configuration;
* observability;
* design-system synchronization;
* CI/CD complexity;
* environment management;
* cross-application navigation concerns.

Frixel does not currently have sufficient product or organizational complexity to justify that overhead.

The initial architecture therefore optimizes for:

* simplicity;
* consistency;
* development velocity;
* shared components;
* unified branding;
* unified navigation;
* centralized observability;
* easier deployment;
* easier maintenance.

Application separation becomes an explicit architectural option rather than a default assumption.

---

# 5. Technology Direction

The primary web stack is:

| Layer                | Technology                                           |
| -------------------- | ---------------------------------------------------- |
| Framework            | Next.js                                              |
| Language             | TypeScript                                           |
| Styling              | Tailwind CSS                                         |
| Component System     | Frixel Design System                                 |
| Rendering            | Server Components by default                         |
| Client Interactivity | React Client Components                              |
| Backend API          | FastAPI                                              |
| API Contract         | REST / OpenAPI                                       |
| Authentication       | Backend-controlled authentication                    |
| Content              | CMS + file-based content where appropriate           |
| Testing              | Unit, integration, component, and end-to-end testing |
| Deployment           | Containerized / managed deployment                   |
| Package Management   | Monorepo-managed                                     |

Technology choices must remain subordinate to architectural requirements.

---

# 6. Application Architecture

The frontend follows a layered feature-oriented structure rather than organizing the entire application around technical types.

Conceptually:

```text
Next.js Application
│
├── app/
│   ├── public routes
│   ├── academy routes
│   ├── docs routes
│   └── authenticated routes
│
├── features/
│   ├── consultation
│   ├── academy
│   ├── authentication
│   ├── contact
│   └── ...
│
├── components/
│   ├── ui
│   ├── layout
│   └── shared
│
├── lib/
│   ├── api
│   ├── auth
│   ├── validation
│   ├── analytics
│   └── utilities
│
└── config/
    ├── navigation
    ├── metadata
    └── application configuration
```

The exact directory structure may evolve, but architectural ownership must remain clear.

---

# 7. Next.js App Router

Frixel will use the **Next.js App Router** as the application routing model.

The App Router provides:

* nested layouts;
* route-level loading states;
* route-level error boundaries;
* Server Components;
* streaming;
* metadata APIs;
* route organization;
* server-side rendering capabilities.

Route structure should reflect user-facing domains.

Example:

```text
app/
├── page.tsx
├── services/
│   ├── page.tsx
│   ├── software-engineering/
│   ├── consulting/
│   └── academy/
├── work/
├── about/
├── contact/
├── academy/
├── docs/
└── portal/
```

Routes should communicate product structure rather than implementation details.

---

# 8. Server Components by Default

Frixel frontend components should be **Server Components by default**.

A component should become a Client Component only when it requires browser-side capabilities or interactive state.

Typical reasons include:

* user interaction;
* local state;
* event handlers;
* browser APIs;
* client-side subscriptions;
* interactive animations requiring client execution;
* specialized third-party client libraries.

This establishes a deliberate boundary:

```text
Server Component
      │
      ├── Fetch data
      ├── Render content
      ├── Generate metadata
      └── Compose UI
             │
             ▼
       Client Component
             │
             ├── Interaction
             ├── Local state
             └── Browser APIs
```

The default should be to keep components on the server unless client execution is justified.

---

# 9. Client Components

Client Components must have a clear reason for existing.

Examples:

* navigation menus;
* interactive forms;
* accordions;
* dialogs;
* dashboards;
* charts;
* interactive filters;
* rich editors;
* browser-dependent functionality.

Client Components should remain as small and isolated as practical.

Avoid converting entire route trees into Client Components merely because one child component requires interactivity.

Preferred:

```text
Server Page
│
├── Server Content
├── Server Data
└── Client Interactive Component
```

Avoid:

```text
Client Page
└── Everything runs in browser
```

This preserves server rendering benefits and reduces unnecessary client-side JavaScript.

---

# 10. Route and Layout Architecture

Layouts should represent stable user-experience boundaries.

Example:

```text
Root Layout
│
├── Public Layout
│   ├── Marketing Navigation
│   └── Marketing Footer
│
├── Academy Layout
│   ├── Academy Navigation
│   └── Academy Footer
│
├── Documentation Layout
│   └── Documentation Navigation
│
└── Portal Layout
    ├── Authenticated Navigation
    └── Portal Shell
```

Layouts should contain:

* persistent navigation;
* shared visual structure;
* contextual providers where required;
* metadata defaults;
* persistent UI.

They should not contain unrelated business logic.

---

# 11. Feature Architecture

Complex user-facing functionality should be organized into features.

A feature may contain:

```text
feature/
├── components/
├── hooks/
├── schemas/
├── api/
├── utilities/
└── types/
```

For example:

```text
features/
└── consultation/
    ├── components/
    ├── schemas/
    ├── api/
    └── types/
```

Feature modules should own feature-specific behavior.

Shared components should not become dumping grounds for unrelated business logic.

---

# 12. Design System Integration

The frontend must consume the Frixel Design System rather than independently defining visual primitives throughout the application.

The design system should provide reusable primitives such as:

* buttons;
* inputs;
* forms;
* cards;
* dialogs;
* navigation;
* typography;
* spacing;
* badges;
* tables;
* alerts;
* loading indicators;
* empty states.

Architecture:

```text
Frixel Design System
        │
        ▼
Shared UI Components
        │
        ▼
Feature Components
        │
        ▼
Routes / Pages
```

Design consistency is an architectural concern, not merely a visual concern.

---

# 13. Frontend / Backend Boundary

The frontend communicates with the FastAPI backend through explicit API contracts.

```text
Next.js
   │
   │ HTTPS
   ▼
FastAPI API
   │
   ├── Application Layer
   ├── Domain Layer
   └── Infrastructure
            │
            ▼
       PostgreSQL
```

The frontend must not:

* connect directly to PostgreSQL;
* implement database queries;
* access private infrastructure;
* reproduce backend authorization rules as the security boundary;
* embed provider credentials;
* bypass backend business workflows.

Frontend validation improves user experience.

Backend validation protects the system.

Both are required.

---

# 14. API Consumption

API communication should be centralized through a typed API layer.

Conceptually:

```text
UI
 │
 ▼
Feature API Function
 │
 ▼
Typed API Client
 │
 ▼
FastAPI
```

Components should not contain repeated low-level HTTP configuration.

Centralization provides:

* consistent headers;
* authentication handling;
* error normalization;
* request tracing;
* API versioning;
* retry policy where appropriate;
* type safety;
* easier testing.

The frontend should consume the published API contract rather than independently guessing backend behavior.

---

# 15. API Versioning

The backend API is versioned independently of frontend routes.

Current direction:

```text
/api/v1/...
```

The frontend API layer must explicitly identify the API contract it consumes.

A frontend release should not silently depend on undocumented backend behavior.

Breaking API changes require coordinated migration.

---

# 16. Data Fetching

Data fetching strategy depends on the type of data.

### Static or infrequently changing data

Prefer server rendering and caching.

Examples:

* service descriptions;
* company information;
* Academy program descriptions;
* documentation;
* blog content.

### Dynamic public data

Use server-side fetching with appropriate cache and revalidation behavior.

### Authenticated dynamic data

Fetch according to authenticated user context and freshness requirements.

Examples:

* customer dashboard;
* application status;
* Academy student information;
* account information.

### Highly interactive data

Client-side fetching may be appropriate when:

* data changes frequently;
* interaction requires immediate updates;
* polling or subscriptions are justified.

The frontend must avoid turning every request into a client-side request by default.

---

# 17. Caching

Caching is an explicit architectural decision.

The frontend may cache:

* public content;
* static API responses;
* generated pages;
* suitable read-heavy data.

Caching must not compromise correctness for:

* financial information;
* authorization;
* application status;
* transactional state;
* sensitive customer information.

The backend remains the source of truth.

Cache invalidation must be deliberate rather than accidental.

---

# 18. Authentication

Authentication is an application-wide concern but authorization remains a backend responsibility.

The frontend may determine:

* whether a session exists;
* which interface to display;
* whether a route requires authentication;
* what navigation to expose.

The backend must determine:

* whether the user is authenticated;
* whether the user has permission;
* whether the user owns a resource;
* whether the requested operation is allowed.

Conceptually:

```text
Frontend
    │
    ├── Session presentation
    ├── Route protection UX
    └── Navigation
          │
          ▼
      Backend
          │
          ├── Authentication
          ├── Authorization
          ├── Tenant isolation
          └── Resource access
```

Frontend route protection must never be treated as a security boundary.

---

# 19. Authenticated Route Groups

Authenticated experiences should have a dedicated route boundary.

Conceptually:

```text
portal/
├── layout
├── dashboard/
├── applications/
├── settings/
└── ...
```

The portal boundary can later support:

* customer accounts;
* consultancy clients;
* Academy learners;
* developers;
* future SaaS users.

These experiences should remain architecturally separate from the public marketing surface even while living in the same application.

---

# 20. Forms

Forms are a critical interaction boundary for Frixel.

Initial form categories include:

* contact forms;
* consultation requests;
* Academy applications;
* authentication;
* account management;
* future customer workflows;
* future product workflows.

Forms should provide:

1. client-side validation;
2. server-side validation;
3. clear field errors;
4. submission state;
5. success state;
6. failure state;
7. accessibility;
8. protection against duplicate submissions.

The backend remains authoritative.

---

# 21. Error Handling

Errors must be treated as part of the user experience.

The frontend architecture should distinguish:

### Expected user errors

Examples:

* invalid input;
* missing required field;
* invalid file;
* unauthorized action.

These should produce actionable messages.

### Recoverable system errors

Examples:

* temporary API failure;
* timeout;
* unavailable dependent service.

These should provide recovery options where appropriate.

### Unexpected application errors

These should:

* be captured by observability tooling;
* avoid exposing internal details;
* provide a safe user-facing error state.

---

# 22. Loading States

Every asynchronous user workflow must have an intentional loading state.

Loading UX should distinguish:

* initial page loading;
* component loading;
* form submission;
* data refresh;
* navigation;
* background processing.

Skeleton interfaces should only be used where they improve perceived continuity.

Do not create artificial loading states merely for visual effect.

---

# 23. Empty States

Empty states must explain what the user should do next.

Examples:

```text
No applications yet.

Start your first application to begin the financing process.
[Start Application]
```

Empty states are particularly important for:

* dashboards;
* Academy areas;
* customer portals;
* document lists;
* transaction views;
* application histories.

---

# 24. Accessibility

Accessibility is a baseline engineering requirement.

The frontend should target WCAG-aligned accessibility practices.

Required considerations include:

* semantic HTML;
* keyboard navigation;
* visible focus states;
* accessible forms;
* appropriate labels;
* sufficient contrast;
* meaningful headings;
* accessible dialogs;
* screen-reader compatibility;
* reduced-motion support where appropriate;
* accessible error messages.

Accessibility must be considered during component design rather than added after implementation.

---

# 25. Responsive Design

Frixel's primary web experiences should be mobile-first and responsive.

The interface must function across:

* mobile;
* tablet;
* laptop;
* desktop;
* large displays where appropriate.

Responsive behavior should be defined by content and interaction requirements rather than arbitrary device categories.

The design system should provide consistent responsive primitives.

---

# 26. SEO

Public Frixel pages must be optimized for search engines.

SEO responsibilities include:

* semantic HTML;
* page metadata;
* titles;
* descriptions;
* canonical URLs;
* structured data where appropriate;
* sitemap generation;
* robots configuration;
* Open Graph metadata;
* social sharing metadata.

Authenticated application areas generally do not require public indexing.

SEO must not dictate architecture for private product interfaces.

---

# 27. Content Architecture

Editorial content should not automatically be forced into the transactional backend.

Frixel distinguishes between:

### Editorial content

Examples:

* blog posts;
* articles;
* documentation;
* Academy descriptions;
* service pages;
* marketing copy.

### Application data

Examples:

* consultation requests;
* Academy applications;
* customer records;
* financing applications;
* transactions;
* accounts.

Editorial content may be managed through the selected CMS or file-based content system.

Application data belongs to the backend domain model.

This separation prevents the FastAPI application from becoming an unnecessary content-management system.

---

# 28. State Management

State should be classified before introducing a state-management library.

### Local UI state

Examples:

* modal open/closed;
* selected tab;
* expanded section.

Keep local.

### Form state

Keep within the form architecture.

### Server state

Manage through the appropriate server/data-fetching mechanism.

### Global application state

Introduce only when multiple unrelated areas genuinely need the same mutable client state.

Avoid introducing a global state library simply because the application is expected to grow.

---

# 29. Analytics

Analytics should be implemented through explicit events.

Examples:

```text
consultation_started
consultation_submitted
academy_application_started
academy_application_submitted
documentation_viewed
contact_submitted
```

Analytics must not become coupled to core business logic.

Sensitive information must not be sent to analytics systems unless explicitly justified and permitted.

---

# 30. Security

Frontend security follows defense-in-depth principles.

The frontend must:

* avoid exposing secrets;
* avoid embedding private credentials;
* sanitize or safely render untrusted content;
* use secure authentication mechanisms;
* protect sensitive routes;
* avoid leaking backend error details;
* enforce appropriate Content Security Policy where practical;
* validate uploads before submission;
* use HTTPS in production.

Security decisions remain coordinated with the backend security architecture.

---

# 31. File Uploads

Where users upload documents, the frontend is responsible for:

* file selection;
* allowed type guidance;
* size validation;
* upload progress where useful;
* failure handling;
* user feedback.

The backend must independently validate:

* MIME type;
* file content;
* size;
* authorization;
* storage destination;
* malware/security requirements;
* metadata.

Client-side file validation is not a security boundary.

---

# 32. Internationalization

Frixel should architect the frontend so that internationalization can be introduced without restructuring the application.

The initial public experience may begin with English.

Future requirements may include:

* French;
* additional regional languages;
* localized Academy experiences;
* localized product experiences.

Text should not be unnecessarily hardcoded into deeply coupled components.

Internationalization should be introduced when there is a demonstrated product requirement rather than adding unnecessary complexity to the initial platform.

---

# 33. Observability

Frontend observability should capture:

* application errors;
* failed API requests;
* navigation failures;
* important user workflow failures;
* performance metrics;
* selected business events.

Correlation identifiers should be propagated where possible between frontend and backend requests.

Conceptually:

```text
Browser
  │
  │ Request ID
  ▼
Next.js
  │
  │ Correlation ID
  ▼
FastAPI
  │
  ▼
Infrastructure
```

This allows production incidents to be traced across system boundaries.

---

# 34. Performance

Performance priorities include:

1. fast initial rendering;
2. low unnecessary JavaScript;
3. optimized images;
4. efficient fonts;
5. appropriate caching;
6. minimized third-party scripts;
7. efficient API requests;
8. predictable client hydration.

Performance optimization must be evidence-driven.

Do not introduce architectural complexity merely to optimize theoretical bottlenecks.

---

# 35. Dependency Rules

Frontend dependencies should follow these boundaries:

```text
Routes
  │
  ▼
Features
  │
  ├── Shared Components
  ├── API Client
  ├── Validation
  └── Utilities
```

Shared infrastructure must not import application-specific feature modules.

For example:

```text
components/ui
```

must not depend on:

```text
features/consultation
```

But:

```text
features/consultation
```

may depend on:

```text
components/ui
```

This prevents dependency inversion at the frontend level.

---

# 36. Frontend Architecture Rules

The following rules are mandatory unless an ADR explicitly overrides them.

### Rule 1 - Server first

Use Server Components by default.

### Rule 2 - Client deliberately

Use Client Components only when browser interactivity requires them.

### Rule 3 - Backend authority

Never rely on frontend authorization for security.

### Rule 4 - API boundary

Frontend communicates with backend through explicit API contracts.

### Rule 5 - No database access

The frontend never accesses PostgreSQL directly.

### Rule 6 - Feature ownership

Feature-specific behavior belongs to the feature.

### Rule 7 - Shared UI remains generic

Shared components must remain domain-agnostic.

### Rule 8 - Design system first

Do not recreate design-system primitives inside individual features.

### Rule 9 - Validate twice

Client validation improves UX; server validation enforces correctness.

### Rule 10 - Measure before optimizing

Performance and architectural optimization should be evidence-driven.

---

# 37. Current Route Ownership

The initial application should conceptually divide into the following areas:

| Area               | Purpose                               | Current Status |
| ------------------ | ------------------------------------- | -------------- |
| Marketing          | Explain Frixel and its services       | Current        |
| Services           | Engineering and consultancy offerings | Current        |
| Work               | Demonstrate engineering work          | Current        |
| Academy            | Developer education                   | Current        |
| Consultation       | Lead/conversion workflow              | Current        |
| Documentation      | Technical knowledge                   | Current        |
| Blog               | Editorial/engineering content         | Current        |
| Authentication     | Account access foundation             | Near-term      |
| Customer Portal    | Client experience                     | Future         |
| Developer Portal   | Developer/product experience          | Future         |
| Product Interfaces | Future Frixel products                | Future         |

This distinction prevents future concepts from being mistaken for current requirements.

---

# 38. Current vs Future Architecture

## Current

Frixel should optimize for:

* one Next.js application;
* shared design system;
* public marketing experience;
* Academy;
* documentation;
* blog/content;
* consultation funnel;
* backend API integration;
* SEO;
* accessibility;
* production observability.

## Near-term

Potential additions include:

* authenticated users;
* Academy learner accounts;
* CMS workflows;
* customer inquiry management;
* improved analytics;
* internal administrative interfaces.

## Future

Potential architectural expansion includes:

* customer portal;
* developer portal;
* product dashboards;
* infrastructure management interfaces;
* multi-product account system;
* advanced real-time interfaces.

These future capabilities should not dictate unnecessary complexity in the initial frontend.

---

# 39. When to Split the Frontend

A separate frontend application may be introduced when one or more of the following becomes true:

* independent deployment is materially valuable;
* teams require independent ownership;
* security boundaries require isolation;
* release cycles diverge significantly;
* the application becomes operationally difficult to maintain as one unit;
* product domains have substantially different architectures;
* independent scaling requirements emerge;
* customer/product interfaces become sufficiently complex.

The decision must be recorded in an ADR.

The default is:

> **Do not split the frontend until there is a demonstrated reason to split it.**

---

# 40. Future Portal Architecture

The authenticated portal should eventually become a platform boundary rather than a collection of unrelated dashboards.

Conceptually:

```text
Frixel Account
      │
      ▼
Authenticated Platform
      │
      ├── Customer Experience
      ├── Academy Experience
      ├── Developer Experience
      └── Product Experiences
```

The exact model depends on future product strategy.

The frontend should therefore avoid coupling authentication directly to one specific product.

---

# 41. Testing Architecture

Testing should exist at multiple levels.

### Unit tests

For:

* utilities;
* validation;
* deterministic transformations;
* domain-independent frontend logic.

### Component tests

For:

* reusable components;
* form behavior;
* interactive UI;
* accessibility behavior.

### Integration tests

For:

* API interaction;
* authentication flows;
* feature workflows.

### End-to-end tests

For critical user journeys.

Initial critical flows may include:

```text
Visitor
  → Services
  → Consultation
  → Submit Request
```

and:

```text
Visitor
  → Academy
  → Program
  → Application
  → Submit
```

Future authenticated workflows should receive equivalent coverage.

---

# 42. Deployment Architecture

The frontend is independently deployable from the FastAPI backend.

Conceptually:

```text
                    Internet
                       │
             ┌─────────┴─────────┐
             ▼                   ▼
        Next.js Web          FastAPI API
             │                   │
             │                   ├── PostgreSQL
             │                   ├── Redis
             │                   └── External Providers
             │
             └────── HTTPS ──────┘
```

The two applications share contracts but remain independently deployable.

Frontend deployment must support:

* environment configuration;
* preview deployments;
* production deployments;
* rollback;
* observability;
* secure secret handling.

---

# 43. Environment Management

Frontend environments should distinguish at minimum:

```text
development
staging
production
```

Environment variables must be classified into:

### Public configuration

Safe for browser exposure.

### Server-only configuration

Never exposed to the client.

The distinction must be enforced through framework conventions and code review.

Secrets must never be committed to source control.

---

# 44. Documentation Requirements

Frontend architectural decisions must be documented.

Significant decisions should use ADRs.

Examples:

```text
ADR-001 - Next.js as frontend framework
ADR-002 - Single frontend application
ADR-003 - Server Components by default
ADR-004 - API boundary between Next.js and FastAPI
ADR-005 - Content system architecture
ADR-006 - Authentication architecture
```

The exact numbering should follow the repository's ADR convention.

---

# 45. Architecture Review Triggers

This document should be reviewed when:

* the first authenticated portal is introduced;
* Academy accounts become production functionality;
* the first Frixel SaaS product launches;
* multiple frontend teams are introduced;
* frontend deployment becomes a bottleneck;
* a second independent web application becomes necessary;
* the content architecture changes;
* authentication architecture changes;
* major Next.js architectural changes are adopted.

---

# 46. Architectural Invariants

Regardless of future evolution, the following principles should remain stable:

1. **Frontend is not the system of record.**
2. **Backend authorization is authoritative.**
3. **Server rendering is preferred where practical.**
4. **Client-side execution must be justified.**
5. **Features own feature-specific behavior.**
6. **Shared components remain reusable and domain-agnostic.**
7. **The design system is the visual foundation.**
8. **API contracts are explicit.**
9. **Accessibility is part of engineering quality.**
10. **Security does not depend on client-side controls.**
11. **Architecture evolves in response to demonstrated complexity.**
12. **The frontend must support Frixel's current business without blocking future products.**

---

# 47. Success Criteria

The frontend architecture is successful when:

* a new engineer can understand the application structure quickly;
* public pages remain fast and SEO-friendly;
* interactive functionality remains isolated;
* API interactions are predictable;
* frontend and backend responsibilities are unambiguous;
* authentication does not become coupled to a single product;
* design remains consistent across Frixel experiences;
* critical workflows are testable;
* production failures are observable;
* new product experiences can be introduced without rewriting the entire application;
* application splitting remains possible if future scale justifies it.

---

# 48. Final Architectural Principle

Frixel's frontend should be:

> **Simple enough to move quickly, structured enough to remain maintainable, server-first by default, strict about frontend/backend boundaries, and flexible enough to evolve into a multi-product platform without prematurely becoming one.**

The initial architecture deliberately chooses **one well-structured Next.js application** over premature frontend fragmentation.

Future complexity must be earned by actual product, organizational, or operational requirements.

---
