# Architecture Diagrams

This directory contains the visual architecture models for Frixel Labs.

The diagrams complement the architecture documents in `docs/01-architecture/`. They are not a replacement for architectural specifications, implementation documentation, or Architecture Decision Records.

The purpose of this directory is to provide a concise visual representation of how the major parts of Frixel Labs relate to one another.

---

## 1. Purpose

Architecture diagrams should make important system relationships understandable at a glance.

They should help engineers answer questions such as:

* What systems make up Frixel Labs?
* How do users interact with the platform?
* How are frontend and backend systems separated?
* How are backend modules organized?
* Where does application data live?
* What infrastructure supports the applications?
* Where are the security boundaries?
* How does telemetry move through the system?

The diagrams should therefore focus on **relationships, boundaries, ownership, and flow** rather than implementation detail.

---

# 2. Diagram Inventory

The architecture diagrams are organized according to the architecture documents.

```text
diagrams/
├── README.md
├── 01-system-context.md
├── 02-monorepo-structure.md
├── 03-application-architecture.md
├── 04-backend-architecture.md
├── 05-frontend-architecture.md
├── 06-data-architecture.md
├── 07-infrastructure-architecture.md
├── 08-security-architecture.md
└── 09-observability-architecture.md
```

Each diagram has one primary architectural question.

| Diagram                             | Primary question                                             |
| ----------------------------------- | ------------------------------------------------------------ |
| `01-system-context.md`              | Who and what interacts with Frixel?                          |
| `02-monorepo-structure.md`          | How is the repository organized?                             |
| `03-application-architecture.md`    | How do the major application capabilities relate?            |
| `04-backend-architecture.md`        | How does a backend request move through the system?          |
| `05-frontend-architecture.md`       | How is the frontend structured and connected to the backend? |
| `06-data-architecture.md`           | Where does application data live and who owns it?            |
| `07-infrastructure-architecture.md` | How are applications deployed and operated?                  |
| `08-security-architecture.md`       | Where are the trust boundaries and security controls?        |
| `09-observability-architecture.md`  | How is system behavior observed?                             |

---

# 3. Diagram Technology

Frixel Labs uses **Mermaid** as the default architecture-diagram format.

Mermaid diagrams should be embedded directly inside Markdown documents.

Example:

```mermaid
flowchart LR
    User --> Web
    Web --> API
    API --> Database
```

This provides several advantages:

* diagrams remain editable
* diagrams are stored as text
* changes are visible in Git diffs
* diagrams can be reviewed through pull requests
* GitHub can render Mermaid
* no binary diagram files are required
* diagrams remain close to their architectural documentation

External diagramming tools such as Figma, Excalidraw, or draw.io may be used during design exploration, but the repository's authoritative architecture diagrams should remain represented as maintainable source.

---

# 4. Source of Truth

Architecture diagrams are **visual representations of architectural decisions**.

The authoritative source for a decision is:

1. Architecture documentation for the architectural model.
2. ADRs for significant architectural decisions.
3. Diagrams for visual representation.

Therefore:

```text
Architecture Document
        │
        ├──────────────► Diagram
        │
        └──────────────► ADR
```

A diagram must not introduce an architectural relationship that contradicts the corresponding architecture document.

If a diagram and architecture document disagree, the discrepancy must be resolved rather than silently choosing one.

---

# 5. Diagram Scope

Architecture diagrams should operate at an appropriate abstraction level.

A diagram should normally show:

* systems
* applications
* modules
* major infrastructure
* data stores
* external services
* trust boundaries
* important flows
* ownership boundaries

A diagram should normally avoid:

* individual functions
* individual classes
* every database column
* implementation-specific variables
* temporary infrastructure
* irrelevant third-party libraries
* low-level framework internals

Those details belong in implementation documentation.

---

# 6. Diagram Hierarchy

Frixel architecture diagrams follow a progressive level of detail.

```text
Level 1
System Context
      ↓
Level 2
Application Architecture
      ↓
Level 3
Backend / Frontend / Data
      ↓
Level 4
Infrastructure / Security / Observability
      ↓
Implementation Documentation
```

Each level should be understandable without requiring the reader to inspect every lower-level diagram.

---

# 7. Diagram Conventions

## 7.1 Direction

Use the direction that best represents the relationship.

Common conventions:

```text
flowchart LR
```

for request/data flows.

```text
flowchart TB
```

for layered architectures.

Do not force every diagram into the same orientation.

---

## 7.2 Arrows

Arrows should represent meaningful relationships.

Examples:

```text
User → Web Application
```

means interaction.

```text
API → PostgreSQL
```

means data access.

```text
Application → Payment Provider
```

means an external integration.

Arrow labels should be used when the relationship is otherwise ambiguous.

Example:

```mermaid
flowchart LR
    API -->|HTTPS| Provider
```

---

# 8. Boundaries

Trust and ownership boundaries should be visually obvious.

Typical boundaries include:

```text
Internet
    │
    └── Frixel Platform
            │
            ├── Web
            ├── API
            ├── Workers
            └── Data
```

Security diagrams should explicitly represent trust boundaries.

Application diagrams should explicitly represent architectural boundaries.

Infrastructure diagrams should explicitly represent deployment boundaries.

---

# 9. C4-Inspired Modeling

Frixel Labs uses a **C4-inspired approach**, without requiring strict adherence to every C4 notation rule.

The useful hierarchy is:

```text
Context
  ↓
Container
  ↓
Component
  ↓
Implementation
```

For example:

### Context

```text
Customer
   ↓
Frixel Platform
   ↓
External Providers
```

### Container

```text
Web Application
API
Worker
Database
```

### Component

```text
API
├── Auth
├── Academy
├── Consulting
├── CRM
└── Content
```

Implementation-level diagrams should normally live with the relevant engineering documentation rather than this directory.

---

# 10. Color and Styling

Diagrams should remain readable in both light and dark environments.

Avoid excessive styling.

Use visual distinction only when it communicates architectural meaning.

Useful categories include:

* Frixel-owned systems
* external systems
* data stores
* user/client actors
* security boundaries

Do not assign decorative colors simply to make diagrams look attractive.

Architecture diagrams are communication tools, not marketing artwork.

---

# 11. Naming

Diagram labels must use the terminology established by the architecture documents.

For example, use:

```text
FastAPI API
```

rather than introducing an alternative term such as:

```text
Python Service
```

Similarly, use:

```text
PostgreSQL
```

rather than:

```text
DB
```

when referring to the primary database.

Consistent naming prevents conceptual drift.

---

# 12. Ownership

Each diagram should have a clear architectural owner.

| Diagram        | Primary owner               |
| -------------- | --------------------------- |
| System Context | Architecture / Product      |
| Monorepo       | Engineering                 |
| Application    | Architecture / Engineering  |
| Backend        | Backend Engineering         |
| Frontend       | Frontend Engineering        |
| Data           | Backend / Data Architecture |
| Infrastructure | Platform / DevOps           |
| Security       | Security Architecture       |
| Observability  | Platform / SRE              |

Ownership does not mean that only one team may modify the diagram.

It means that the named owner is responsible for ensuring that the diagram remains accurate.

---

# 13. Change Management

Architecture diagrams must be updated when the architecture changes.

Examples:

* adding a major application
* introducing a new infrastructure service
* changing the database strategy
* introducing a new external integration
* changing authentication architecture
* introducing distributed workers
* splitting the modular monolith
* changing deployment topology
* introducing a major observability system

A pull request that introduces a significant architectural change should update the relevant diagram in the same change set.

---

# 14. Diagram Review Checklist

Before merging a diagram change, verify:

* [ ] The diagram matches the relevant architecture document.
* [ ] Names match established Frixel terminology.
* [ ] Trust boundaries are represented where relevant.
* [ ] Ownership boundaries are clear.
* [ ] Arrows represent actual relationships.
* [ ] External systems are clearly distinguished.
* [ ] No unnecessary implementation detail has been introduced.
* [ ] The diagram remains readable at normal screen size.
* [ ] Mermaid syntax renders successfully.
* [ ] The change does not contradict an existing ADR.
* [ ] Related diagrams remain consistent.

---

# 15. Diagram Lifecycle

Architecture diagrams follow the lifecycle:

```text
Draft
  ↓
Reviewed
  ↓
Accepted
  ↓
Active
  ↓
Superseded
  ↓
Archived
```

An architecture diagram should not simply be deleted when the underlying architecture changes.

Where historical context is useful, the old diagram should be retained through Git history or explicitly marked as superseded.

---

# 16. Relationship With ADRs

Diagrams and ADRs serve different purposes.

### Architecture document

Answers:

> What is the architecture?

### Diagram

Answers:

> What does the architecture look like?

### ADR

Answers:

> Why did we choose this architecture?

For example:

```text
04-backend-architecture.md
        │
        │ describes
        ▼
04-backend-architecture.md
        │
        │ visualized by
        ▼
diagrams/04-backend-architecture.md
        │
        │ decisions justified by
        ▼
docs/02-adr/0002-modular-monolith.md
```

The three should remain consistent.

---

# 17. Diagram Quality Standards

A good architecture diagram should:

* communicate one primary idea
* have a clear entry point
* have a clear direction of flow where applicable
* use consistent terminology
* avoid unnecessary crossing lines
* avoid excessive nesting
* show important boundaries
* remain understandable without oral explanation
* be maintainable by another engineer

A diagram that requires its author to explain every element has probably become too detailed.

---

# 18. What Should Not Become a Diagram

Not every technical concept requires a diagram.

Avoid diagrams for:

* simple CRUD flows
* obvious folder structures already represented by the repository tree
* trivial API endpoints
* individual utility functions
* simple configuration
* small data transformations
* temporary implementation details

The purpose of this directory is architectural communication.

---

# 19. Future Diagram Categories

As Frixel grows, additional diagrams may be introduced for:

* multi-tenant architecture
* event architecture
* payment architecture
* Academy platform architecture
* customer portal
* developer portal
* CI/CD pipeline
* disaster recovery
* regional deployment
* SaaS platform architecture
* infrastructure products

These should be added only when the underlying system becomes complex enough to justify them.

---

# 20. Diagram Evolution

The architecture is intentionally designed to evolve.

The initial platform is expected to resemble:

```text
                   Users
                     │
                     ▼
              Next.js Web App
                     │
                  HTTPS
                     │
                     ▼
              FastAPI Application
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
   PostgreSQL      Redis      External APIs
```

As Frixel grows, additional components may appear:

```text
                         Users
                           │
                           ▼
                    Edge / CDN
                           │
                    ┌──────┴──────┐
                    ▼             ▼
                 Web App        API
                                  │
                    ┌─────────────┼─────────────┐
                    ▼             ▼             ▼
               PostgreSQL       Redis        Workers
                                                  │
                                                  ▼
                                           External Services
```

If the architecture eventually evolves into independently deployed services, the diagrams should evolve with it.

The diagrams should never force the architecture to become more complex simply because the diagram format supports greater detail.

---

# 21. Principle

The Frixel architecture diagram strategy follows one rule:

> **Make architectural relationships visible without hiding them behind unnecessary complexity.**

Diagrams exist to improve engineering understanding, not to demonstrate architectural sophistication.

They should remain:

* accurate
* minimal
* maintainable
* version-controlled
* reviewable
* consistent with the architecture
* useful to engineers joining the company

This directory is therefore part of the architecture documentation system and must be maintained with the same discipline as source code.
