# ADR-0007: API Versioning

**Status:** Accepted
**Date:** 2026-10-05
**Amended:** 2026-11-08: backend references updated from FastAPI to NestJS per [ADR-0011](0011-backend-framework-nestjs.md). The decision itself is unchanged.

## Context

Frixel Labs will expose backend capabilities through APIs consumed by its web applications and, potentially, future mobile applications, integrations, developer tools, and external clients.

As the platform evolves, API contracts will change.

Changes may include:

* Adding new fields.
* Adding new resources.
* Changing validation rules.
* Changing response structures.
* Changing authentication requirements.
* Deprecating functionality.
* Introducing new business capabilities.

The API therefore needs a versioning strategy that allows the backend to evolve without unnecessarily breaking existing clients.

The strategy must remain simple enough for the current modular-monolith architecture while providing a clear compatibility boundary for future consumers.

## Decision

Frixel Labs will use **explicit URL-based API versioning**.

The initial API version will be:

```text
/api/v1
```

For example:

```text
/api/v1/users
/api/v1/organizations
/api/v1/academy/courses
```

The API version represents a compatibility boundary for the external API contract.

### Versioning principle

A new major API version will be introduced when a change cannot be made while maintaining the compatibility expectations of the existing version.

The initial strategy therefore distinguishes between:

* **Backward-compatible changes**, which remain within the existing version.
* **Breaking changes**, which require a new major version.

For example:

```text
/api/v1/users
```

may continue evolving through compatible additions.

A materially incompatible contract would become:

```text
/api/v2/users
```

## Backward-Compatible Changes

The following changes will generally be considered compatible when implemented carefully:

* Adding a new endpoint.
* Adding an optional request field.
* Adding a response field when clients are expected to tolerate additional fields.
* Adding a new optional capability.
* Improving internal implementation without changing the contract.
* Adding new enum values only where clients are explicitly designed to tolerate them.
* Adding optional query parameters.

Compatibility must be evaluated according to actual client behavior rather than assumed solely from the shape of the code change.

## Breaking Changes

Changes that materially alter the existing contract require a new major API version or another explicitly approved compatibility strategy.

Examples include:

* Removing an endpoint.
* Removing or renaming a required field.
* Changing the meaning of an existing field.
* Changing a response structure in an incompatible way.
* Changing authentication semantics incompatibly.
* Changing validation behavior such that previously valid requests become invalid without a migration path.
* Changing resource semantics in a way that existing clients cannot safely handle.

The decision to classify a change as breaking should be deliberate and documented.

## Version Scope

Versioning applies to the **public API contract**, not to every internal implementation component.

Internal modules, repositories, database schemas, and infrastructure may evolve without creating a new API version when the external contract remains compatible.

The conceptual boundary is:

```text
Frontend / External Client
          │
          ▼
     /api/v1
          │
          ▼
   Application Layer
          │
          ▼
   Domain / Infrastructure
```

Internal implementation changes should therefore not automatically produce new API versions.

## API Contract Ownership

The backend owns the API contract.

API behavior should be explicitly represented through request and response schemas and documented through OpenAPI.

The frontend and other clients consume the contract; they do not define backend authorization, validation, or persistence behavior.

API contracts should be reviewed when making changes that could affect compatibility.

## Deprecation

When an API capability must eventually be removed, Frixel Labs should prefer an explicit deprecation process rather than silently removing the capability.

A typical lifecycle is:

```text
Active
  │
  ▼
Deprecated
  │
  ▼
Migration Period
  │
  ▼
Removed
```

Deprecation should communicate:

* What is being deprecated.
* Why it is being deprecated.
* What should replace it.
* Expected migration requirements.
* The intended removal timeline where one is known.

The exact deprecation mechanism may vary depending on the client and API.

## Multiple API Versions

Multiple major API versions may temporarily coexist when required for client migration.

For example:

```text
/api/v1
/api/v2
```

However, maintaining multiple versions introduces additional implementation and testing costs.

Frixel Labs should therefore avoid supporting multiple versions indefinitely.

When a new version is introduced, an explicit migration and retirement strategy should be established.

## Frontend Compatibility

The primary Next.js application is expected to evolve alongside the backend.

However, the frontend must still consume the API through the defined contract rather than relying on backend implementation details.

The fact that the frontend and backend are maintained within the same monorepo does not eliminate the need for API boundaries.

This preserves architectural separation and keeps the API usable by future clients.

## Internal APIs

Not every internal function or module interaction requires HTTP versioning.

Internal module interfaces should use appropriate application-level interfaces rather than unnecessarily converting internal calls into versioned HTTP APIs.

API versioning is primarily concerned with externally consumed HTTP contracts.

## Alternatives Considered

### 1. No explicit API versioning

Rejected.

Without an explicit version boundary, breaking changes would be more difficult to manage as additional clients are introduced.

The risk increases as APIs become consumed outside the immediate frontend application.

### 2. Header-based versioning

Not selected as the initial strategy.

Header-based versioning can provide a clean URL structure, but it makes API version discovery and manual interaction less obvious.

URL-based versioning provides a simple and visible contract:

```text
/api/v1
```

### 3. Query-parameter versioning

Rejected.

A version such as:

```text
/api/users?version=1
```

makes the compatibility boundary less explicit and can complicate routing and documentation.

### 4. Version every endpoint independently

Rejected.

Independent endpoint versioning would increase API complexity and make the overall compatibility model difficult to reason about.

Major versions will instead represent broader API contract boundaries.

### 5. Continuous breaking changes with coordinated client releases

Rejected as the general strategy.

This approach could work while Frixel Labs controls every client, but it becomes increasingly fragile when future mobile applications, external integrations, or third-party consumers are introduced.

## Consequences

### Positive

* Clear and visible compatibility boundary.
* Simple routing and documentation.
* Easy discovery of the current API version.
* Existing clients can remain on a stable major version during migration.
* Internal implementation can evolve independently.
* Supports future external API consumers.
* Straightforward OpenAPI organization.
* Avoids premature complexity around sophisticated API compatibility infrastructure.

### Negative

* Multiple versions may temporarily require duplicated API behavior.
* Breaking changes require migration planning.
* Deprecated versions create maintenance overhead.
* Poor version discipline can result in unnecessary API versions.

### Neutral

The presence of `/api/v1` does not imply that every change requires a new version.

Version changes are reserved for meaningful compatibility boundaries.

## Architectural Impact

This decision establishes API versioning as part of the public backend contract.

It affects:

* NestJS controller routing (`app.setGlobalPrefix('api')` + versioned paths).
* OpenAPI documentation.
* Frontend API clients.
* Mobile clients.
* External integrations.
* Deprecation processes.
* API testing.
* API observability.
* Future public developer APIs.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/06-backend-architecture.md`
* `docs/01-architecture/07-frontend-architecture.md`
* `docs/01-architecture/10-security-architecture.md`
* `docs/01-architecture/11-observability-architecture.md`

## Related ADRs

* ADR-0003: Frontend Application Strategy
* ADR-0004: Backend Architecture
* ADR-0006: Authentication and Authorization Model
* ADR-0008: Event Architecture

## Review Conditions

This decision should be reconsidered if:

* API consumers require a substantially different versioning mechanism.
* Frixel Labs introduces a large external developer ecosystem.
* API compatibility becomes difficult to manage with URL-based major versions.
* Independent product APIs require different compatibility policies.
* A gateway or API-management layer introduces capabilities that materially change the versioning strategy.

Any significant change to the versioning model should be documented through a new ADR.

## Decision Summary

Frixel Labs will use **URL-based major API versioning**, beginning with:

```text
/api/v1
```

Backward-compatible changes remain within the existing major version. Breaking contract changes require a new major version, such as `/api/v2`.

API versioning applies to externally consumed contracts, not internal implementation details.

> **Make compatibility explicit, keep versions few, and introduce a new version only when the contract genuinely breaks.**
