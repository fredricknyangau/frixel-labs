# ADR-0001: Monorepo

**Status:** Accepted
**Date:** 2026-10-05

## Context

Frixel Labs is being developed as an engineering company, consultancy, and Developer Academy, with future plans for additional software products and infrastructure capabilities.

The repository therefore needs to support multiple applications, shared packages, infrastructure definitions, development tooling, tests, and documentation without creating unnecessary repository boundaries.

The architecture already defines the following top-level responsibilities:

```text
frixel-labs/
├── apps/        # Applications
├── packages/    # Shared packages
├── infra/       # Infrastructure
├── scripts/     # Repository and operational automation
├── tooling/     # Development tooling
├── tests/       # Test infrastructure
└── docs/        # Company, architecture, product, and engineering documentation
```

As Frixel Labs grows, different products and applications may eventually have different deployment lifecycles and ownership boundaries. The repository strategy therefore needs to support both the current integrated environment and future separation where justified.

The primary question is whether Frixel Labs should organize these components as multiple independent repositories or as a single repository.

## Decision

Frixel Labs will use a **monorepo** as its primary source-control and development structure.

The monorepo will contain the company's applications, shared packages, infrastructure definitions, tooling, tests, scripts, and architectural documentation.

The repository will provide a single source of truth for the code and engineering artifacts that collectively form the Frixel Labs platform.

### Repository responsibilities

The repository will use clear top-level boundaries:

| Directory   | Responsibility                                                             |
| ----------- | -------------------------------------------------------------------------- |
| `apps/`     | Deployable applications                                                    |
| `packages/` | Reusable shared libraries and packages                                     |
| `infra/`    | Infrastructure definitions and configuration                               |
| `scripts/`  | Repository and operational automation                                      |
| `tooling/`  | Developer tooling and configuration                                        |
| `tests/`    | Shared or cross-application test infrastructure                            |
| `docs/`     | Company, architecture, engineering, product, and operational documentation |

These boundaries are architectural responsibilities rather than merely organizational preferences.

### Application boundaries

Applications will remain independently structured within `apps/`.

The monorepo does **not** mean that all applications must share:

* The same runtime.
* The same deployment lifecycle.
* The same release schedule.
* The same framework.
* The same infrastructure.

For example, the primary web application and backend application may be developed in the same repository while remaining independently deployable.

### Shared packages

Reusable code may be placed under `packages/` when it has a clear ownership and reuse case.

Shared packages should not become a mechanism for creating unnecessary coupling between applications.

A package should have a clearly defined purpose and stable interface.

Application-specific business logic should remain within the application or domain that owns it rather than being moved into shared packages merely to avoid duplication.

### Infrastructure and tooling

Infrastructure definitions and engineering tooling remain in the same repository so that application changes and the infrastructure or automation required to support them can be reviewed together.

This provides a consistent change history and allows infrastructure changes to be versioned alongside the systems they support.

### Documentation

Architectural and engineering documentation remains part of the monorepo.

This ensures that important technical decisions, architecture definitions, and implementation guidance evolve alongside the systems they describe.

## Alternatives Considered

### 1. Multiple repositories

Rejected as the initial strategy.

Separate repositories would create additional boundaries between applications, shared packages, infrastructure, tooling, and documentation.

This could introduce unnecessary overhead for:

* Cross-project changes.
* Dependency coordination.
* Version management.
* Shared tooling.
* Architectural changes spanning multiple components.
* Documentation synchronization.

Multiple repositories may become appropriate for specific products or organizational boundaries in the future, but they are not required at the current stage.

### 2. One repository per application

Rejected as the default.

This would make each application independently manageable, but would make shared packages, infrastructure, tooling, and cross-application changes more difficult to coordinate.

It would also introduce repository boundaries before Frixel Labs has demonstrated a need for them.

### 3. Monorepo with unrestricted sharing

Rejected.

A monorepo does not justify unrestricted dependencies between applications or domains.

Without dependency boundaries, the repository could become tightly coupled despite having a single source-control boundary.

The monorepo must therefore be combined with explicit architectural boundaries.

## Consequences

### Positive

* One source of truth for the engineering organization.
* Easier cross-application changes.
* Simplified shared tooling.
* Simplified dependency management.
* Shared infrastructure and documentation remain close to the systems they describe.
* Easier repository-wide refactoring.
* Consistent engineering standards.
* Easier discovery of related code and documentation.
* Supports multiple applications without immediately creating repository fragmentation.

### Negative

* The repository can become large as Frixel Labs grows.
* CI/CD pipelines require careful scoping so unrelated changes do not trigger unnecessary work.
* Dependency boundaries must be actively maintained.
* Poor repository discipline could allow unrelated applications to become tightly coupled.
* Repository-wide tooling can become complex if not kept proportional to the organization's needs.

### Neutral

A monorepo does not require every component to be deployed together.

Deployment boundaries and repository boundaries are separate architectural concerns.

## Architectural Impact

This decision establishes the repository boundary for Frixel Labs' engineering systems.

It influences:

* Application architecture.
* Backend and frontend organization.
* Shared package design.
* Infrastructure management.
* CI/CD.
* Testing.
* Developer tooling.
* Documentation.
* Dependency management.

The monorepo is the default repository strategy. A separate repository requires an explicit architectural or organizational reason rather than being created automatically as new products emerge.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/04-monorepo-architecture.md`
* `docs/01-architecture/05-application-architecture.md`
* `docs/01-architecture/09-infrastructure-architecture.md`

## Related ADRs

* ADR-0002: Modular Monolith
* ADR-0003: Frontend Application Strategy
* ADR-0004: Backend Architecture
* ADR-0010: Infrastructure Strategy

## Review Conditions

This decision should be reconsidered if:

* Repository scale creates significant engineering or CI/CD constraints.
* Organizational ownership becomes sufficiently independent to justify separate repositories.
* Security or access-control requirements require stronger repository isolation.
* A product becomes operationally independent from the rest of Frixel Labs.
* Regulatory or contractual requirements require repository separation.
* The cost of maintaining the monorepo materially exceeds its coordination benefits.

Any such change should be documented through a new ADR rather than silently changing the repository strategy.

## Decision Summary

Frixel Labs will use a **monorepo** as its primary engineering repository.

Applications, shared packages, infrastructure, tooling, tests, scripts, and documentation will coexist under clearly defined boundaries.

The monorepo provides centralized coordination without requiring all components to share the same runtime, deployment lifecycle, or architectural boundary.

> **One repository for coordination; explicit boundaries for architecture.**
