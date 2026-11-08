# Frixel Labs - Monorepo Architecture

**Document ID:** FRX-ARCH-004
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Engineering Leadership
**Scope:** Frixel Labs source repository
**Last Updated:** August 2026

---

# 1. Purpose

This document defines the physical and logical architecture of the Frixel Labs monorepo.

It establishes:

* repository structure
* application boundaries
* shared package strategy
* dependency rules
* import rules
* ownership
* tooling
* infrastructure organization
* documentation organization
* testing organization
* future extraction strategy

The objective is to make the repository predictable.

A new engineer should be able to determine:

* where code belongs
* where shared code belongs
* which applications depend on which packages
* which directories they may modify
* where infrastructure lives
* where architecture documentation lives
* how future products can be introduced without destabilizing the platform

---

# 2. Architectural Decision

Frixel Labs uses a **monorepo** as its primary repository strategy.

The monorepo contains the source, infrastructure, tooling, documentation, and shared packages required to develop and operate Frixel systems.

The monorepo is not intended to mean that everything is tightly coupled.

The opposite is the objective:

> **One repository, explicit boundaries.**

---

# 3. Why a Monorepo

The monorepo is appropriate for Frixel's current stage because the company is building several related capabilities:

```text
Engineering
Consulting
Academy
Content
Developer Experience
Future Products
```

These capabilities will naturally share:

* engineering standards
* authentication
* design systems
* API contracts
* development tooling
* infrastructure conventions
* documentation
* CI/CD practices

A monorepo provides a single place to manage these relationships.

---

# 4. Monorepo Trade-offs

| Benefit                          | Cost                          |
| -------------------------------- | ----------------------------- |
| Shared tooling                   | Larger repository             |
| Atomic cross-application changes | CI complexity can grow        |
| Consistent standards             | Requires strong boundaries    |
| Easier code discovery            | More code in one repository   |
| Shared packages                  | Risk of excessive coupling    |
| Unified CI/CD                    | Potentially longer pipelines  |
| Easier refactoring               | Requires ownership discipline |

The primary risk is not repository size.

The primary risk is **accidental coupling**.

Therefore, repository boundaries are treated as architectural boundaries.

---

# 5. Repository Structure

The initial repository structure is:

```text
frixel/
│
├── apps/
│
├── packages/
│
├── infra/
│
├── tooling/
│
├── scripts/
│
├── .github/
│
├── docs/
│
├── tests/
│
├── .env.example
├── .gitignore
├── README.md
└── ...
```

The structure should remain intentionally small.

Directories should be introduced when there is a real need for them.

---

# 6. `apps/`

`apps/` contains independently runnable Frixel applications.

An application represents a deployable runtime rather than a reusable library.

Initial conceptual structure:

```text
apps/
├── web/
├── api/
└── ...
```

Future applications may include:

```text
apps/
├── web/
├── api/
├── academy/
├── developer/
├── customer/
└── ...
```

However, separate applications should only be introduced when they provide meaningful deployment, security, operational, or organizational boundaries.

---

# 7. Application Definition

A directory belongs under `apps/` when it has an independent runtime.

Examples:

```text
apps/web/
```

A Next.js application.

```text
apps/api/
```

The primary NestJS application.

A reusable authentication library does **not** belong under `apps/`.

It belongs under `packages/`.

---

# 8. Current Application Strategy

Frixel initially favors a small number of applications.

The expected starting point is:

```text
apps/
├── web/
└── api/
```

The public website, Academy experience, documentation, resources, and related web surfaces should not automatically become separate applications.

Similarly, backend domains should initially live inside the primary modular monolith rather than becoming independent services.

---

# 9. Application Boundaries

Applications must have explicit boundaries.

For example:

```text
apps/web
     │
     ▼
apps/api
     │
     ├── Identity
     ├── Academy
     ├── Consulting
     ├── Projects
     ├── Content
     └── Communications
```

The web application communicates with the API through defined contracts.

It should not directly access the API application's internal modules.

---

# 10. `packages/`

`packages/` contains reusable libraries and shared capabilities.

Examples may include:

```text
packages/
├── frontend/
├── backend/
├── types/
├── config/
└── ...
```

Packages should exist because multiple consumers genuinely benefit from sharing them.

---

# 11. Shared Package Principle

The existence of duplicated code is not automatically a reason to create a shared package.

The preferred sequence is:

```text
Specific Implementation
        ↓
Repeated Requirement
        ↓
Stable Common Concept
        ↓
Shared Package
```

This prevents premature abstraction.

---

# 12. Shared Package Categories

Potential package categories include:

## Frontend packages

```text
packages/frontend/
```

Shared UI primitives, utilities, or design-system implementation.

## Backend packages

```text
packages/backend/
```

Reusable backend infrastructure that is genuinely shared.

## Types

```text
packages/types/
```

Shared schemas or generated contract representations where appropriate.

## Configuration

```text
packages/config/
```

Shared tooling or configuration primitives.

These categories should not become mandatory simply because the directories exist.

---

# 13. Avoid the `common/` Dumping Ground

Frixel should avoid:

```text
packages/
└── common/
```

becoming a collection of unrelated:

```text
utils.ts
helpers.ts
misc.ts
constants.ts
```

Such packages create hidden coupling.

Shared code should have:

* clear purpose
* clear ownership
* stable API
* documented consumers

---

# 14. Package API Surface

Packages should expose the smallest useful public API.

Internal implementation details should remain private.

Conceptually:

```text
package/
├── public/
└── internal/
```

Consumers should depend on the package's intended public interface rather than internal files.

This allows implementation changes without unnecessary repository-wide breakage.

---

# 15. Package Dependencies

Dependencies should follow a controlled direction.

A conceptual model is:

```text
apps
  ↓
domain/application packages
  ↓
shared infrastructure packages
```

A package should not depend on an application.

For example:

```text
packages/auth
```

must not depend on:

```text
apps/web
```

or:

```text
apps/api
```

Applications may consume packages.

Packages must not consume application internals.

---

# 16. `infra/`

`infra/` contains infrastructure definitions and configuration.

Conceptually:

```text
infra/
├── docker/
├── terraform/
├── environments/
└── ...
```

Infrastructure should describe how systems are provisioned and operated.

It should not contain application business logic.

---

# 17. Infrastructure Environments

Infrastructure should distinguish between:

```text
Development
Staging
Production
```

Conceptually:

```text
infra/
└── environments/
    ├── development/
    ├── staging/
    └── production/
```

The exact implementation may evolve as deployment infrastructure matures.

---

# 18. `tooling/`

`tooling/` contains development tooling used to maintain consistency across the repository.

Potential responsibilities include:

* linting configuration
* formatting configuration
* type checking
* code generation
* repository validation
* development utilities

Tooling should remain separate from application runtime code.

---

# 19. `scripts/`

`scripts/` contains operational and developer automation that does not justify becoming a reusable package or application.

Examples:

```text
scripts/
├── database/
├── development/
├── deployment/
└── maintenance/
```

Scripts should have:

* clear names
* documented purpose
* safe defaults
* appropriate failure handling

Scripts that become critical infrastructure should eventually be promoted into a more formal tool or documented operational workflow.

---

# 20. `.github/`

`.github/` contains repository-level GitHub configuration.

Conceptually:

```text
.github/
├── workflows/
├── ISSUE_TEMPLATE/
├── PULL_REQUEST_TEMPLATE.md
└── ...
```

Responsibilities include:

* CI/CD
* automated checks
* issue templates
* pull request templates
* repository automation

CI configuration should reflect the repository's ownership and dependency boundaries.

---

# 21. `docs/`

`docs/` contains internal technical and organizational documentation.

The documentation hierarchy is defined separately, but broadly:

```text
docs/
├── 00-company/
├── 01-architecture/
├── 02-adr/
├── 03-engineering/
├── 04-api/
├── 05-security/
├── 06-devops/
├── 07-product/
├── 08-design/
├── 09-academy/
├── 10-developer-relations/
├── 11-operations/
└── 12-reference/
```

Documentation is treated as part of the engineering system.

---

# 22. Root-Level Files

The repository root should contain only files with repository-wide relevance.

Examples:

```text
README.md
.env.example
.gitignore
LICENSE
...
```

Application-specific configuration should remain within the relevant application or package.

The root should not become a dumping ground for unrelated configuration files.

---

# 23. Backend Repository Structure

The backend application should follow the architecture defined in later backend documentation.

Conceptually:

```text
apps/api/
├── src/
│   ├── modules/
│   ├── core/
│   └── cli/
├── prisma/
│   ├── schema/
│   └── migrations/
├── test/
├── package.json
└── ...
```

The precise backend structure will be defined in:

```text
06-backend-architecture.md
```

This document establishes only the repository-level boundary.

---

# 24. Frontend Repository Structure

The frontend application should similarly remain self-contained.

Conceptually:

```text
apps/web/
├── app/
├── components/
├── lib/
├── public/
├── tests/
└── ...
```

The precise frontend structure belongs in:

```text
07-frontend-architecture.md
```

---

# 25. Tests

Testing should primarily live close to the application or package it tests.

For example:

```text
apps/api/
├── app/
└── tests/
```

and:

```text
packages/some-package/
├── src/
└── tests/
```

Repository-wide integration and end-to-end tests may live in a dedicated location when their scope crosses application boundaries.

---

# 26. Test Ownership

Tests belong to the system they validate.

A test should have a clear answer to:

> Which behavior does this test protect?

Avoid a single massive root-level test suite containing unrelated tests for every application.

---

# 27. Import Rules

The monorepo must enforce dependency direction.

General rule:

```text
Application
    ↓
Allowed Package
```

is valid.

```text
Package
    ↓
Application
```

is not.

Similarly:

```text
Domain A
    ↓
Domain B Public Interface
```

may be valid.

But:

```text
Domain A
    ↓
Domain B Internal Implementation
```

is prohibited.

---

# 28. Cross-Domain Access

Within the modular monolith, modules share the same runtime and initially share the same PostgreSQL instance.

That does not eliminate boundaries.

A domain should interact with another domain through:

* public application interfaces
* explicit domain services
* defined events
* approved shared abstractions

Direct manipulation of another module's internal state is prohibited unless explicitly justified.

---

# 29. Database Boundary

The initial system may use one PostgreSQL database.

Conceptually:

```text
                 PostgreSQL
                     │
        ┌────────────┼────────────┐
        │            │            │
     Academy     Consulting     Projects
        │            │            │
     Owns data    Owns data    Owns data
```

The database is shared infrastructure.

Data ownership remains domain-specific.

This distinction is critical for future service extraction.

---

# 30. Configuration Boundary

Configuration should be owned by the application or infrastructure layer that consumes it.

Avoid:

```text
packages/common/config/
```

containing every environment-specific setting for every application.

Shared configuration should only exist where the configuration model itself is genuinely shared.

---

# 31. Secrets

Secrets must never be committed to the repository.

The repository may contain:

```text
.env.example
```

containing variable names and safe placeholder values.

Actual secrets belong in the appropriate secret-management system.

---

# 32. Code Generation

Generated code must be clearly distinguished from handwritten code.

Where generated artifacts are committed, their generation process must be documented.

Where generated artifacts can safely be produced during CI or development, committing them should be avoided unless there is a concrete reason.

---

# 33. Dependency Management

Dependencies should be explicit.

Each application or package should declare its own runtime and development dependencies where appropriate.

Avoid installing repository-wide dependencies simply because one application requires them.

The goal is:

```text
Dependency
    ↓
Known Consumer
    ↓
Known Reason
```

---

# 34. Versioning Strategy

The initial monorepo should favor coordinated repository releases rather than premature independent package versioning.

Internally:

```text
Repository
   ↓
Applications
   ↓
Packages
```

can evolve together.

Independent package versioning becomes appropriate when a package:

* has external consumers
* follows an independent release lifecycle
* requires compatibility guarantees
* has meaningful adoption outside the repository

---

# 35. Internal Packages vs Public Packages

Not every package is public.

The default assumption is:

> **Internal until intentionally published.**

A package should become public only after:

* API stability
* documentation
* ownership
* security review
* licensing considerations
* maintenance commitment

have been established.

---

# 36. Ownership

Every significant application and package must have an owner.

Ownership should answer:

* Who maintains it?
* Who reviews changes?
* Who responds to incidents?
* Who approves architectural changes?

As the organization grows, ownership may be represented through:

```text
CODEOWNERS
```

and corresponding engineering documentation.

---

# 37. Ownership Boundaries

Ownership should follow architectural boundaries.

For example:

```text
Identity
    → Identity ownership

Academy
    → Academy ownership

Consulting
    → Consulting ownership
```

Shared infrastructure should have explicit platform ownership.

No critical component should depend on an ambiguous "everyone owns it" model.

---

# 38. Pull Request Boundaries

Pull requests should make ownership and impact clear.

A change touching:

```text
apps/api/modules/academy/
```

should normally involve the appropriate Academy ownership.

A change affecting:

```text
packages/auth/
```

may require review from owners of consuming applications.

The larger the blast radius, the stronger the review requirement should be.

---

# 39. CI/CD Boundaries

CI should eventually become dependency-aware.

A change to:

```text
packages/types/
```

may affect:

```text
apps/web/
apps/api/
```

The CI system should eventually determine which affected applications and packages require validation.

This can be introduced progressively.

The initial priority is correctness and reliable validation, not maximum CI optimization.

---

# 40. Local Development

A new engineer should be able to clone the repository and understand:

```text
Where the applications are
Where shared packages are
How infrastructure runs
How tests run
Where documentation lives
How the development environment is configured
```

The repository README remains the entry point for setup instructions.

Application-specific setup belongs with the application.

---

# 41. Monorepo Boundary Diagram

The conceptual repository architecture is:

```text
                         Frixel Monorepo
                              │
       ┌──────────────────────┼──────────────────────┐
       │                      │                      │
      apps                 packages                infra
       │                      │                      │
   ┌───┴───┐            ┌─────┴─────┐          Deployment
   │       │            │           │          Infrastructure
  web     api        Shared      Platform
   │       │         Libraries   Capabilities
   │       │
   └───┬───┘
       │
       ▼
     Runtime
```

Supporting systems:

```text
tooling
scripts
.github
docs
```

provide repository-wide capabilities.

---

# 42. Future Product Expansion

Future products should initially be evaluated as applications or modules rather than automatically becoming separate repositories.

For example:

```text
apps/
├── web/
├── api/
├── academy/
└── future-product/
```

may eventually become appropriate.

However, a future product should remain in the monorepo while shared development provides meaningful benefits.

Extraction into a separate repository should be an intentional architectural decision.

---

# 43. Service Extraction

A backend module may eventually become a separately deployable service.

The progression is:

```text
Monorepo
   ↓
Modular Monolith
   ↓
Strong Domain Boundary
   ↓
Independent Operational Requirement
   ↓
Service Extraction
```

The extraction should preserve:

* domain ownership
* API contracts
* data ownership
* observability
* security boundaries

The service should not be extracted merely because the module has become large in terms of lines of code.

---

# 44. Repository Extraction

A separate repository may become appropriate when:

* a product has an independent organization
* release cycles are materially different
* access requirements differ
* security boundaries require isolation
* external contributors need a narrower repository
* infrastructure or operational requirements diverge significantly

Until then, the monorepo remains the default.

---

# 45. Architectural Anti-Patterns

The following should be avoided.

## The God Package

One package becomes the dependency of almost everything.

## The God Application

One application owns unrelated business capabilities without boundaries.

## Cross-Application Imports

Applications importing each other's internals.

## Shared Database Without Ownership

Every module freely reading and mutating every table.

## Utility Explosion

Everything moves into shared utility packages.

## Repository-as-Dependency Graph

The mere fact that code exists in the same repository is treated as permission to depend on it.

---

# 46. Repository Governance

Changes to the monorepo structure should be deliberate.

Creating a new top-level directory should answer:

1. What responsibility does it represent?
2. Why can the responsibility not live in an existing directory?
3. Who owns it?
4. What dependency rules apply?
5. Is it an application, package, infrastructure, tooling, or documentation concern?

Structural changes with architectural impact should be documented through an ADR.

---

# 47. Current Repository Contract

The current architectural contract is:

```text
apps/
    Deployable applications

packages/
    Reusable libraries and capabilities

infra/
    Infrastructure definitions

tooling/
    Development and repository tooling

scripts/
    Automation scripts

.github/
    GitHub automation and governance

docs/
    Organizational and technical documentation
```

This is the baseline structure.

---

# 48. What This Architecture Intentionally Does Not Decide

This document does not yet finalize:

* exact Next.js project structure
* exact NestJS module structure
* exact PostgreSQL schema
* exact cloud provider
* exact Terraform layout
* event infrastructure
* service mesh
* Kubernetes
* microservice boundaries
* independent package release strategy

Those decisions belong to subsequent architecture documents or ADRs.

---

# 49. Evolution Strategy

The monorepo should evolve through evidence.

```text
Need
 ↓
Evaluate Existing Boundary
 ↓
Extend Existing Structure
 ↓
Create New Package/Application if Justified
 ↓
Document Boundary
 ↓
Automate Validation
```

Do not create structure for hypothetical future requirements.

---

# 50. Architectural Success Criteria

The monorepo architecture is successful when an engineer can answer:

* Where does this code belong?
* Who owns it?
* What can it depend on?
* What can depend on it?
* Is it reusable?
* Is it deployable?
* Where are its tests?
* Where is its documentation?
* How does it get deployed?
* What happens if this becomes a separate service later?

If those answers are clear, the repository is doing its job.

---

# 51. Final Principle

The Frixel monorepo exists to maximize **cohesion without sacrificing boundaries**.

The governing principle is:

> **Keep related systems together, keep unrelated responsibilities separated, and make every dependency intentional.**

The repository should make collaboration easier without making coupling invisible.

---

# 52. Next Document

The next architecture document is:

```text
05-application-architecture.md
```

That document will move one level deeper.

It will define how Frixel applications-particularly the primary NestJS modular monolith-are structured internally, including:

* modules
* domain boundaries
* application services
* domain logic
* infrastructure adapters
* inter-module communication
* transactions
* events
* dependency direction
* module extraction criteria
