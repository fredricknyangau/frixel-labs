# Architecture Decision Records

## Purpose

This directory contains the **Architecture Decision Records (ADRs)** for Frixel Labs.

ADRs document significant architectural decisions, their context, considered alternatives, consequences, and current status.

The purpose of an ADR is not to describe the entire architecture.

The architecture documentation describes **what the system is**.

The ADRs explain **why important architectural decisions were made**.

This distinction must remain explicit.

---

## Relationship to Architecture Documentation

Frixel Labs maintains three complementary layers of architectural documentation:

```text
Architecture Principles
        │
        ▼
Architecture Documentation
        │
        ▼
Architecture Decision Records
```

### Architecture Principles

Define the constraints and principles that guide engineering decisions.

Location:

```text
docs/01-architecture/03-architecture-principles.md
```

### Architecture Documentation

Describes the current architecture, its boundaries, components, relationships, and operational characteristics.

Location:

```text
docs/01-architecture/
```

### Architecture Decision Records

Explain important decisions that shaped the architecture.

Location:

```text
docs/02-adr/
```

An ADR should therefore not duplicate an entire architecture document.

## Current Decision Index

| ADR | Decision |
| --- | --- |
| [0001](0001-monorepo.md) | Use a monorepo with explicit application and package boundaries. |
| [0002](0002-modular-monolith.md) | Build the backend as a modular monolith before considering service decomposition. |
| [0003](0003-frontend-application-strategy.md) | Begin with one primary Next.js web application. (hosts: see ADR-0016; admin app: see ADR-0018) |
| [0004](0004-backend-architecture.md) | ~~Use FastAPI and Python for the primary backend API.~~ **Superseded by ADR-0011.** |
| [0005](0005-postgresql-system-of-record.md) | Use PostgreSQL as the authoritative transactional system of record. |
| [0006](0006-authentication-and-authorization-model.md) | Keep identity verification and authorization server-side and distinct. |
| [0007](0007-api-versioning.md) | Use URL-based API versions as compatibility boundaries. |
| [0008](0008-event-architecture.md) | Start with in-process events and defer distributed event infrastructure. |
| [0009](0009-service-extraction-criteria.md) | Extract a service only when measurable independence requirements justify it. |
| [0010](0010-infrastructure-strategy.md) | Prefer managed, reproducible infrastructure when it reduces operational burden. |
| [0011](0011-backend-framework-nestjs.md) | Build the backend in NestJS (TypeScript) as a modular monolith. Supersedes ADR-0004. |
| [0012](0012-data-access-prisma.md) | Use Prisma with SQL-first, reviewed, forward-only migrations; raw SQL only via parameterised APIs. Amends ADR-0005's data-access guidance. |
| [0013](0013-academy-content-workflow.md) | Author Academy content as Markdown + YAML in Git; publish to immutable Postgres versions. No CMS. |
| [0014](0014-authentication-implementation.md) | Invite-only accounts, argon2id, server-side Postgres sessions, lockout. Refines ADR-0006. (staff MFA and sessions: see ADR-0019) |
| [0015](0015-web-api-integration.md) | Same-origin rewrites of `/api/v1/*`; CSRF via SameSite + Origin check + required header. |
| [0016](0016-academy-own-host.md) | Serve the Academy on its own host from the same Next.js app via host-based routing; host-only session cookie. |
| [0017](0017-learner-data-exposure.md) | Learner data is private by default (journal never staff-readable); portfolios public only by revocable consent; outcomes aggregates suppress figures from fewer than 10 learners. |
| [0018](0018-admin-ui-placement.md) | Admin UI is a separate `apps/admin` Next.js app on its own host; argued against the ADR-0016 precedent. *Accepted 2026-11-11.* |
| [0019](0019-staff-authentication-and-permissions.md) | Staff TOTP MFA with an operator-issued enrolment code, 30 min idle / 12 h absolute staff sessions, step-up, and a code-level role-to-permission map. Refines ADR-0014. *Accepted 2026-11-11.* |
| [0020](0020-platform-audit-log.md) | `platform` module with an append-only `audit_events` table written in the caller's transaction; needs a second DB role to be tamper-resistant. *Accepted 2026-11-11.* |
| [0021](0021-admin-area-registry.md) | Admin console areas come from a typed, static product registry served by the API and filtered by permission; adds `pre_launch` stage and `academy.pii:reveal`. *Accepted 2026-11-11.* |
| [0022](0022-academy-management-in-admin.md) | Academy management in the admin console: CI content publishing with recorded runs (amends 0013), new permissions (amends 0019), portfolio hide, staff export vs learner self-export (amends 0017), erasure, email paused. *Accepted 2026-11-12.* |
| [0023](0023-outbound-messages.md) | Transactional outbox in `platform` for email (Gmail API, Resend later) and Telegram staff alerts; encrypted payloads, 90-day retention, Telegram minimisation; new `site` module for company-site leads; one shared email layout. *Accepted 2026-11-13.* |
| [0024](0024-learner-profile-and-study-time.md) | Learner profile and study windows are learner-private (amends 0017); bounded study lengths and optional weekly target; finish-early rule; learner-zone weeks; owner account routes (name, password, sessions). *Accepted 2026-11-13.* |

---

# ADR Principles

## 1. Record decisions, not implementation details

An ADR should capture a meaningful architectural choice.

Good:

> Frixel Labs uses a modular monolith as the initial backend architecture.

Weak:

> The backend has a `routers` directory.

The second statement belongs in architecture or development documentation unless it represents a significant decision.

---

## 2. Record the reasoning

The most valuable part of an ADR is usually the reasoning behind the decision.

Document:

* the problem
* the context
* constraints
* alternatives
* trade-offs
* consequences
* why the selected option was preferred

Do not merely record what technology was selected.

---

## 3. Prefer explicit trade-offs

Architecture decisions involve trade-offs.

An ADR should make those trade-offs visible.

For example:

```text
Decision:
Use a modular monolith initially.

Benefits:
- simpler deployment
- simpler local development
- strong module boundaries
- lower operational complexity

Costs:
- less independent deployment
- shared runtime
- eventual extraction may require additional work

Reason:
The current scale does not justify distributed-system complexity.
```

This is more valuable than simply stating:

```text
We use a modular monolith.
```

---

## 4. Do not record every decision

Not every engineering choice requires an ADR.

Create an ADR when a decision is:

* architectural
* consequential
* difficult to reverse
* likely to be questioned later
* relevant to multiple engineers or systems
* important for long-term maintainability
* likely to affect future architecture

Do not create ADRs for trivial implementation choices.

---

# ADR Numbering

ADRs use sequential numeric identifiers:

```text
0001
0002
0003
...
```

The number identifies the ADR permanently.

Numbers must not be reused.

If an ADR becomes obsolete, retain it and change its status rather than deleting or renumbering it.

Example:

```text
0001-monorepo.md
```

---

# File Naming

Use:

```text
NNNN-short-decision-name.md
```

Examples:

```text
0001-monorepo.md
0002-modular-monolith.md
0003-frontend-application-strategy.md
```

Use lowercase kebab-case.

Keep filenames concise and descriptive.

---

# ADR Status

Each ADR must have one of the following statuses:

| Status     | Meaning                                                   |
| ---------- | --------------------------------------------------------- |
| Proposed   | Decision is being considered but has not been accepted    |
| Accepted   | Decision is currently authoritative                       |
| Superseded | Replaced by a newer ADR                                   |
| Deprecated | No longer applicable, but retained for historical context |

The default status for an approved architectural decision is:

```text
Accepted
```

---

# ADR Structure

Every ADR should use the following structure.

```markdown
# ADR NNNN: <Decision Title>

## Status

Accepted

## Date

YYYY-MM-DD

## Context

<Problem and circumstances requiring a decision.>

## Decision

<The decision that was made.>

## Alternatives Considered

### Alternative 1 — <Name>

<Description>

Advantages:
- ...

Disadvantages:
- ...

### Alternative 2 — <Name>

<Description>

Advantages:
- ...

Disadvantages:
- ...

## Consequences

### Positive

- ...

### Negative

- ...

### Neutral / Trade-offs

- ...

## Architectural Impact

<Which parts of the architecture are affected.>

## Related Architecture

- `../01-architecture/...`

## Related ADRs

- `NNNN-...`

## Review Conditions

<Conditions that should trigger reconsideration of this decision.>
```

Not every ADR needs every optional section, but the decision context and consequences must be clear.

---

# Context

The `Context` section should answer:

> Why did this decision need to be made?

Include relevant constraints such as:

* current company stage
* expected scale
* engineering team size
* operational complexity
* security requirements
* maintainability
* cost
* deployment requirements
* expected evolution

Do not rewrite the entire architecture here.

---

# Decision

The `Decision` section must state the selected approach unambiguously.

Avoid vague language.

Prefer:

```text
Frixel Labs will use a modular monolith as the initial backend architecture.
```

over:

```text
We intend to consider a modular architecture.
```

When the decision is conditional, state the condition explicitly.

---

# Alternatives Considered

Important alternatives should be documented.

This does not mean every conceivable technology must be listed.

Include realistic alternatives that could reasonably have been selected.

For example, a backend architecture decision might compare:

```text
Modular monolith
Microservices
Serverless functions
```

The purpose is to preserve the reasoning, not to produce a technology catalog.

---

# Consequences

Every meaningful decision has consequences.

Document both benefits and costs.

Do not write only positive consequences.

A useful ADR makes future engineers aware of what the organization knowingly accepted.

---

# Architectural Impact

Explain which architectural boundaries are affected.

Examples:

```text
Backend
Data
Infrastructure
Security
Observability
Frontend
Developer workflow
Deployment
```

Keep this concise.

---

# Review Conditions

Some decisions should be revisited only when specific conditions occur.

Examples:

```text
Review this decision if:

- deployment independence becomes a significant requirement
- a module requires independent scaling
- team ownership becomes strongly separated
- operational complexity remains manageable after service extraction
```

This prevents premature architecture changes while keeping the architecture adaptable.

---

# Current vs Future Architecture

ADRs must distinguish between:

```text
Current decision
```

and:

```text
Potential future evolution
```

A future possibility is not automatically an architectural commitment.

For example:

```text
The system may eventually extract independently deployable services
if module boundaries, scaling requirements, or organizational ownership justify the change.
```

This does not mean:

```text
Frixel Labs currently uses microservices.
```

Never confuse an evolution path with the current architecture.

---

# Superseding an ADR

When a decision changes, do not rewrite history.

Create a new ADR.

Example:

```text
0005-postgresql-system-of-record.md
```

may later be superseded by:

```text
0021-data-platform-evolution.md
```

The newer ADR should state:

```text
Supersedes: ADR 0004
```

The original ADR should be updated to:

```text
Status: Superseded
Superseded by: ADR 0021
```

The original reasoning must remain available.

---

# ADR Lifecycle

The normal lifecycle is:

```text
Proposed
   │
   ▼
Accepted
   │
   ├──────────────► Deprecated
   │
   ▼
Superseded
```

Not every ADR must pass through every state.

---

# Source of Truth

ADRs describe architectural decisions.

They do not override the architecture documentation automatically.

When a conflict exists between an ADR and the current architecture documentation, investigate the conflict.

Do not silently assume that the ADR is correct merely because it has an earlier number.

The current accepted architecture and accepted decisions must remain consistent.

If an architectural decision changes, create or update the appropriate ADR and then update the affected architecture documentation through the normal documentation process.

---

# ADR Quality Standards

A high-quality ADR should be:

### Clear

A new engineer should understand the decision without requiring the original author.

### Specific

The decision should be concrete enough to guide implementation.

### Honest

Trade-offs and limitations must be documented.

### Concise

Do not turn an ADR into a design specification.

### Reversible where appropriate

Document what would cause the decision to be reconsidered.

### Historically useful

A future engineer should be able to understand why the decision existed.

---

# What Requires an ADR

Typical Frixel Labs decisions that may warrant ADRs include:

* application architecture
* modular monolith versus service decomposition
* backend framework
* frontend framework
* database strategy
* SQL/data-access strategy
* repository architecture
* API versioning
* authentication architecture
* authorization model
* multi-tenancy strategy
* infrastructure deployment model
* managed versus self-managed infrastructure
* observability strategy
* major external-provider integration patterns
* major security architecture decisions
* major data-storage decisions

These are candidates, not an automatic ADR list.

Each candidate must be evaluated for architectural significance.

---

# What Does Not Usually Require an ADR

Do not create ADRs for routine implementation details such as:

* variable naming
* individual function structure
* ordinary CRUD implementation
* CSS choices
* minor UI layout decisions
* routine test organization
* ordinary bug fixes
* formatting
* individual SQL queries
* ordinary dependency upgrades

Unless a particular choice has broader architectural consequences.

---

# Diagrams

Architecture diagrams belong in:

```text
docs/01-architecture/diagrams/
```

ADRs should reference diagrams when useful but should not duplicate them.

For example:

```markdown
## Related Architecture

- `../01-architecture/06-backend-architecture.md`
- `../01-architecture/diagrams/04-backend-architecture.md`
```

---

# ADR and Code Relationship

ADRs must not contain production implementation code.

They may contain small illustrative snippets or structural examples when necessary to explain a decision, but the primary purpose remains architectural reasoning.

Production implementation belongs in:

```text
apps/
packages/
infra/
scripts/
tooling/
```

---

# Review and Maintenance

ADRs should be reviewed when:

* the architecture changes
* a major system boundary changes
* a decision is superseded
* a major scaling event occurs
* security requirements materially change
* infrastructure strategy changes
* a previously deferred architectural decision becomes relevant

Do not routinely rewrite ADRs merely because implementation details evolve.

---

# Directory Responsibilities

```text
docs/
├── 01-architecture/
│   ├── Architecture documentation
│   └── diagrams/
│       └── Architecture visualization
│
└── 02-adr/
    └── Architectural decision history
```

The responsibilities remain separate:

```text
Architecture documentation
        │
        │ What exists?
        ▼
      System

ADR
        │
        │ Why was it chosen?
        ▼
    Decision history
```

---

# Final Principle

An ADR should allow a future Frixel engineer to answer:

> **What did we decide, why did we decide it, what alternatives did we reject, what trade-offs did we accept, and what would cause us to reconsider it?**

If an ADR cannot answer those questions, it is probably either incomplete or unnecessary.
