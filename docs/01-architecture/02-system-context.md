# Frixel Labs - System Context

**Document ID:** FRX-ARCH-002
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Frixel Labs platform ecosystem
**Last Updated:** August 2026

---

# 1. Purpose

This document defines the system context for Frixel Labs.

It establishes the boundary between:

* people interacting with Frixel
* Frixel-owned software systems
* internal platform capabilities
* external services
* future products

The purpose is to ensure that architectural decisions are made with a clear understanding of **what Frixel owns, what Frixel operates, and what Frixel depends on**.

This document does not define internal implementation details.

---

# 2. System Context Principle

Frixel should not be modeled as a website.

The website is one interface into a broader ecosystem.

The architectural model is:

```text
People
   │
   ▼
Frixel Experiences
   │
   ▼
Frixel Platform
   │
   ├── Identity
   ├── Content
   ├── Academy
   ├── Consulting
   ├── Projects
   ├── Communications
   └── Analytics
   │
   ▼
Frixel Data
   │
   ▼
External Infrastructure & Providers
```

This distinction becomes increasingly important as Frixel develops customer, developer, Academy, and product capabilities.

---

# 3. System Boundary

The Frixel ecosystem consists of three broad zones:

```text
┌─────────────────────────────────────────────────────────────┐
│                       EXTERNAL WORLD                        │
│                                                             │
│ Users · Customers · Developers · Partners · Providers      │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           │ HTTPS / APIs / Email / OAuth
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                       FRIXEL SYSTEMS                        │
│                                                             │
│ Public Web · Academy · Portals · Platform API · Data       │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           │ Infrastructure Interfaces
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  EXTERNAL INFRASTRUCTURE                     │
│                                                             │
│ Cloud · Email · Payments · Identity · AI · Monitoring       │
└─────────────────────────────────────────────────────────────┘
```

The system boundary must remain explicit.

External systems must not be treated as if Frixel controls their behavior, availability, security, or data model.

---

# 4. Primary Actors

## 4.1 Visitor

A visitor interacts with public Frixel experiences without necessarily having an account.

Typical activities:

* viewing company information
* viewing services
* reading articles
* browsing documentation
* exploring courses
* viewing case studies
* subscribing to communications
* initiating a consultation

---

## 4.2 Customer

A customer has an active or historical relationship with Frixel.

Typical activities:

* managing an engagement
* viewing projects
* accessing deliverables
* communicating with Frixel
* managing organization information
* accessing customer-specific resources

Customer capabilities require authenticated access.

---

## 4.3 Academy Learner

An Academy learner interacts with Frixel's education platform.

Typical activities:

* browsing courses
* enrolling
* consuming lessons
* tracking progress
* completing learning activities
* accessing learning resources

---

## 4.4 Developer

A developer interacts with Frixel's technical ecosystem.

Potential activities include:

* reading documentation
* using public APIs
* accessing developer resources
* using SDKs
* contributing to open source
* interacting with future developer tools

The developer experience is expected to become increasingly important as Frixel's technical ecosystem matures.

---

## 4.5 Consultant / Client Stakeholder

A consulting stakeholder may interact with Frixel before, during, or after a consulting engagement.

Typical activities:

* submitting an inquiry
* participating in discovery
* reviewing proposals
* accessing project information
* communicating with the delivery team

---

## 4.6 Frixel Team Member

Internal personnel use Frixel systems to operate the company.

Potential activities:

* managing customers
* managing projects
* managing Academy content
* publishing content
* handling leads
* managing users
* reviewing analytics
* administering the platform

Internal capabilities must be separated from public capabilities through authorization boundaries.

---

## 4.7 Administrator

An administrator has elevated platform privileges.

Administrative capabilities may include:

* user management
* role management
* content management
* Academy management
* project management
* system configuration
* operational visibility
* audit review

Administrative access must be strongly protected and auditable.

---

# 5. Actor Relationship

The primary relationship can be represented as:

```text
                         Frixel Labs
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
     Visitors              Customers           Developers
        │                     │                     │
        │                     │                     │
        ▼                     ▼                     ▼
    Public Web          Customer Portal       Developer Experience
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              │
                              ▼
                       Frixel Platform
                              │
                              ├── Identity
                              ├── Content
                              ├── Academy
                              ├── Consulting
                              ├── Projects
                              └── Communications
```

The Academy introduces an additional primary interaction:

```text
Learner
   │
   ▼
Academy Experience
   │
   ▼
Frixel Platform
   │
   ├── Identity
   ├── Courses
   ├── Lessons
   ├── Enrollments
   └── Progress
```

---

# 6. Frixel-Owned Systems

The initial Frixel ecosystem consists of the following logical systems.

## 6.1 Public Web

The public-facing digital presence of Frixel.

Responsibilities include:

* company presentation
* services
* portfolio
* case studies
* articles
* resources
* documentation discovery
* Academy discovery
* consultation entry points

The public web should be optimized for discoverability, performance, accessibility, and clear communication.

---

## 6.2 Academy

The education experience operated by Frixel.

Responsibilities include:

* course discovery
* enrollment
* learning content
* progress tracking
* learner experience
* Academy administration

The Academy is a current strategic capability rather than merely a future product concept.

---

## 6.3 Customer Experience

The authenticated experience for Frixel customers.

Potential responsibilities:

* organization profile
* project visibility
* engagement information
* deliverables
* customer resources
* communication

The exact scope will evolve with the consulting business.

---

## 6.4 Developer Experience

The technical interface for developers interacting with Frixel.

Potential responsibilities:

* API documentation
* API credentials
* developer resources
* SDKs
* technical guides
* open-source resources
* future developer tooling

Not all developer capabilities need to exist in the initial release.

---

## 6.5 Platform API

The backend platform supporting Frixel experiences.

Initial responsibilities include:

* identity
* users
* organizations
* Academy
* consulting
* projects
* content
* communications
* analytics

The initial implementation is a modular monolith.

---

## 6.6 Platform Data

Frixel's durable application state.

The initial primary system of record is PostgreSQL.

Data ownership is organized by domain rather than treating the database as an unrestricted shared workspace.

---

# 7. Logical System Context

The high-level system context is:

```text
                                      ┌──────────────────┐
                                      │     Visitors     │
                                      └────────┬─────────┘
                                               │
                                      ┌────────▼─────────┐
                                      │    Public Web    │
                                      └────────┬─────────┘
                                               │
                  ┌────────────────────────────┼──────────────────────────┐
                  │                            │                          │
                  ▼                            ▼                          ▼
          ┌──────────────┐            ┌──────────────┐           ┌──────────────┐
          │   Academy    │            │   Customer   │           │   Developer  │
          │ Experience   │            │  Experience  │           │  Experience  │
          └──────┬───────┘            └──────┬───────┘           └──────┬───────┘
                 │                           │                          │
                 └───────────────────────────┼──────────────────────────┘
                                             │
                                             ▼
                                    ┌─────────────────┐
                                    │  Frixel API     │
                                    │ Modular Monolith │
                                    └────────┬────────┘
                                             │
                    ┌────────────────────────┼────────────────────────┐
                    │                        │                        │
                    ▼                        ▼                        ▼
               PostgreSQL                 Redis              External APIs
```

This diagram represents logical relationships rather than deployment topology.

---

# 8. External Systems

Frixel will depend on external systems for capabilities that should not be unnecessarily built internally.

Potential categories include:

```text
External Systems
│
├── Cloud Infrastructure
├── Email Delivery
├── Payment Providers
├── OAuth / Identity Providers
├── AI Providers
├── Analytics
├── Monitoring
├── Object Storage
└── Other SaaS Services
```

Specific providers should be selected based on requirements.

Vendor selection is not established by this document.

---

# 9. External Infrastructure

Frixel's infrastructure will rely on external infrastructure providers for compute, networking, storage, and managed services.

The relationship is:

```text
Frixel Applications
       │
       ▼
Infrastructure Platform
       │
       ├── Compute
       ├── Networking
       ├── Storage
       ├── Database
       └── Supporting Services
```

Frixel remains responsible for the configuration and security of resources under its control.

Provider availability does not eliminate Frixel's responsibility for application-level resilience.

---

# 10. External Email Providers

Email delivery may be provided through a third-party provider.

Potential use cases:

* account verification
* password recovery
* Academy notifications
* customer notifications
* transactional messages
* newsletter delivery

The application should interact through an email abstraction rather than coupling business logic directly to a provider.

---

# 11. Payment Providers

Payment providers may become necessary for:

* Academy payments
* consulting payments
* subscriptions
* future SaaS products

Payment providers are external systems.

The architecture should assume:

* requests can fail
* callbacks can be delayed
* callbacks can be duplicated
* external status may differ temporarily from internal state

Payment integration architecture must therefore include idempotency and reconciliation.

Detailed payment architecture will be documented when payment functionality becomes an active requirement.

---

# 12. Identity Providers

Future authentication may integrate with external identity providers.

Potential mechanisms include:

* OAuth
* enterprise SSO
* social identity providers

External identity providers should remain adapters around Frixel's identity domain rather than becoming the domain itself.

---

# 13. AI Providers

Future Frixel products may use external AI providers.

The architecture should avoid allowing provider-specific APIs to spread through business logic.

Preferred structure:

```text
Frixel Domain
     │
     ▼
AI Capability Interface
     │
     ▼
Provider Adapter
     │
     ├── Provider A
     ├── Provider B
     └── Future Provider
```

This allows provider substitution where commercially or technically necessary.

---

# 14. Analytics Systems

Frixel may use analytics infrastructure to understand:

* website behavior
* Academy engagement
* product usage
* conversion
* operational performance

Analytics systems should receive intentionally selected events.

Sensitive internal data should not be sent to analytics providers merely because it is technically possible.

---

# 15. Trust Boundaries

Trust boundaries must be explicit.

The initial model is:

```text
                  UNTRUSTED
                     │
             Internet / Users
                     │
                     ▼
              ┌─────────────┐
              │ Web / API   │
              └──────┬──────┘
                     │
              Authentication
              Authorization
              Validation
                     │
                     ▼
              TRUSTED DOMAIN
              APPLICATION LOGIC
                     │
                     ▼
              DATA BOUNDARY
                     │
                     ▼
                 DATABASE
```

External systems represent separate trust domains.

Credentials, tokens, webhooks, and external responses must therefore be treated as untrusted inputs until validated.

---

# 16. Authentication Boundary

Authentication establishes identity.

Authorization establishes permission.

The distinction must remain explicit.

```text
Request
   │
   ▼
Authentication
   │
   ▼
Identity
   │
   ▼
Authorization
   │
   ▼
Requested Capability
```

A valid authenticated user must not automatically receive access to every resource.

Authorization is evaluated against:

* identity
* organization
* role
* permission
* resource
* action

---

# 17. Organization Boundary

Frixel may support multiple organizations as the customer and product ecosystem develops.

The conceptual relationship is:

```text
User
 │
 ├───────────────┐
 ▼               ▼
Organization A   Organization B
 │
 ├── Members
 ├── Projects
 └── Resources
```

Organization membership must be explicit.

A user's membership in one organization must not implicitly grant access to another organization.

This provides the foundation for future multi-tenant capabilities.

---

# 18. Public vs Authenticated Systems

The system should distinguish clearly between public and authenticated capabilities.

```text
PUBLIC
│
├── Company
├── Services
├── Portfolio
├── Blog
├── Documentation
├── Public Academy Content
└── Consultation Entry
       
AUTHENTICATED
│
├── Customer Portal
├── Academy Progress
├── Project Resources
├── Developer Credentials
└── Administrative Functions
```

The exact access rules are defined by the relevant domain.

---

# 19. Data Flow

A typical request follows:

```text
User
 │
 ▼
Browser / Client
 │
 │ HTTPS
 ▼
Next.js
 │
 │ API Request
 ▼
FastAPI
 │
 ├── Authentication
 ├── Authorization
 ├── Validation
 └── Application Logic
 │
 ▼
Domain Module
 │
 ├── PostgreSQL
 ├── Redis
 └── External Provider
 │
 ▼
Response
 │
 ▼
Client
```

Every boundary should define what happens when the downstream component fails.

---

# 20. External Callback Flow

External providers may initiate requests toward Frixel.

For example:

```text
External Provider
       │
       │ Webhook
       ▼
Frixel API
       │
       ├── Authenticate / Verify
       ├── Validate
       ├── Deduplicate
       └── Process
       │
       ▼
Internal Domain
```

Webhook handlers must not blindly trust external requests.

---

# 21. Future Product Boundary

Infrastructure products, SaaS products, AI products, and developer tools are future directions.

They should not automatically become part of the core platform.

A future product may eventually have:

```text
Frixel Platform
       │
       ├── Identity
       ├── Billing
       ├── Organizations
       └── Shared Capabilities
              │
              ▼
        Product Application
```

The decision to reuse or independently deploy platform capabilities should be made when the product is sufficiently defined.

---

# 22. Product Evolution

The system context should support this progression:

```text
Current
│
├── Public Web
├── Academy
├── Consulting
└── Platform
       │
       ▼
Near Term
│
├── Customer Experience
├── Developer Experience
├── Stronger Content Platform
└── Operational Platform
       │
       ▼
Future
│
├── SaaS Products
├── AI Products
├── Developer Tools
└── Infrastructure Products
```

The architecture should support this evolution without requiring every future system to exist today.

---

# 23. System Interaction Matrix

| Actor / System | Public Web |       Academy |   Customer |     Developer | Platform API | External Providers |
| -------------- | ---------: | ------------: | ---------: | ------------: | -----------: | -----------------: |
| Visitor        |       Read |          Read |          - |          Read |     Indirect |                  - |
| Customer       |       Read | As authorized | Read/Write | As authorized |     Indirect |           Possible |
| Learner        |       Read |    Read/Write |          - |          Read |     Indirect |           Possible |
| Developer      |       Read |          Read |          - |    Read/Write |     Indirect |           Possible |
| Frixel Team    | Read/Write |        Manage |     Manage |        Manage |       Direct |           Possible |
| Administrator  |     Manage |        Manage |     Manage |        Manage |       Direct |           Possible |

`-` indicates no default relationship.

Actual permissions are defined by authorization policies.

---

# 24. Failure Boundaries

Every external dependency introduces a possible failure boundary.

Examples:

```text
Web
 │
 ├── API unavailable
 ├── Database unavailable
 ├── Redis unavailable
 ├── Email provider unavailable
 ├── Payment provider unavailable
 └── Identity provider unavailable
```

The architecture must define whether each dependency is:

* critical
* optional
* degradable
* retryable
* asynchronous
* replaceable

These decisions belong in the relevant architecture documents and ADRs.

---

# 25. Data Ownership Principle

The existence of a central PostgreSQL database does not mean all modules have unrestricted access to all data.

The conceptual rule is:

```text
Module
   │
   ▼
Owns Domain Data
   │
   ▼
Exposes Intentional Interface
   │
   ▼
Other Modules
```

Direct access across ownership boundaries should require architectural justification.

---

# 26. Security Zones

The system should conceptually maintain:

```text
Zone 1 - Public
────────────────────────
Internet
Public Web
Public API Endpoints


Zone 2 - Authenticated
────────────────────────
Customer
Learner
Developer
Authenticated API


Zone 3 - Internal
────────────────────────
Administrative Functions
Internal Operations


Zone 4 - Data
────────────────────────
PostgreSQL
Sensitive Storage
Secrets


Zone 5 - External
────────────────────────
Third-party Providers
Cloud Services
External APIs
```

The exact network implementation is defined in the infrastructure and security architecture.

---

# 27. System Context Rules

The following rules apply.

### Rule 1

The public website is an interface, not the platform itself.

### Rule 2

The API is an application boundary, not a dumping ground for arbitrary business logic.

### Rule 3

The database is a system of record, not a shared integration mechanism.

### Rule 4

External providers are dependencies and must be isolated.

### Rule 5

Authentication and authorization are distinct concerns.

### Rule 6

Organization boundaries must be explicit.

### Rule 7

Future products must not force premature architecture into the current platform.

### Rule 8

Every important trust boundary must have explicit security controls.

---

# 28. Current Decisions

| Area                      | Current Direction           |
| ------------------------- | --------------------------- |
| Primary public experience | Next.js                     |
| Primary backend           | FastAPI                     |
| Backend deployment model  | Modular monolith            |
| Primary database          | PostgreSQL                  |
| Cache / ephemeral state   | Redis where justified       |
| Identity                  | Central platform capability |
| Organization model        | Supported conceptually      |
| Public API                | REST                        |
| External integrations     | Adapter-based               |
| Future products           | Separate logical boundaries |
| Service extraction        | Requirement-driven          |

---

# 29. Future Considerations

The following remain intentionally open:

* exact cloud provider
* exact hosting topology
* exact email provider
* exact payment providers
* external identity providers
* AI provider strategy
* object-storage provider
* analytics provider
* event infrastructure
* service extraction
* multi-region deployment

These decisions should be made when requirements justify them.

---

# 30. Architectural Implications

This system context establishes several important consequences for later architecture.

### Consequence 1 - Identity Is Cross-Cutting

Users, organizations, roles, and permissions will be shared platform capabilities.

### Consequence 2 - Domain Boundaries Matter

Academy, consulting, projects, content, and other domains should not become one undifferentiated application layer.

### Consequence 3 - External Integrations Need Isolation

Payments, email, AI, OAuth, and other providers should be infrastructure concerns behind explicit interfaces.

### Consequence 4 - Customer Data Requires Strong Isolation

Organization and resource boundaries must be enforced at the application level and, where appropriate, supported by database controls.

### Consequence 5 - Future Products Need Controlled Integration

Future SaaS and infrastructure products should be able to reuse platform capabilities without making the platform dependent on every future product.

---

# 31. Relationship to Other Architecture Documents

This document establishes the system boundary.

The next documents progressively define the internals:

```text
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

The system context should be consulted whenever a new application, integration, or platform capability is proposed.

---

# 32. Completion Criteria

The system context is considered sufficiently defined when an engineer can answer:

* Who interacts with Frixel?
* Which systems does Frixel own?
* Which systems are external?
* What is inside the Frixel platform boundary?
* What are the major trust boundaries?
* Which capabilities are public?
* Which capabilities require authentication?
* How do customers, learners, developers, and staff differ?
* Where do future products fit?
* Which external dependencies exist?
* Where should external integrations terminate?

---

# 33. Summary

Frixel's architecture is centered around a platform rather than a website.

The initial system is intentionally compact:

```text
                         FRIXEL
                            │
             ┌──────────────┼──────────────┐
             │              │              │
          Public         Academy        Portals
            Web             │          Customer/Dev
             │              │              │
             └──────────────┼──────────────┘
                            │
                            ▼
                    Frixel Platform
                            │
             ┌──────────────┼──────────────┐
             │              │              │
          Identity        Domains      Integrations
             │              │              │
             └──────────────┼──────────────┘
                            │
                            ▼
                        PostgreSQL
```

The architecture begins with a small number of systems and strong boundaries.

As Frixel grows, independently deployable components may emerge from those boundaries.

The objective is not to predict every future system.

The objective is to ensure that **future systems can emerge without forcing today's architecture to become unnecessarily complex.**
