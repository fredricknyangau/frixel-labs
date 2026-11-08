# ADR-0011: Backend Framework: NestJS

**Status:** Accepted (decided by Fred 2026-11-06; implementation by agent, pending review)
**Date:** 2026-11-06
**Supersedes:** [ADR-0004](0004-backend-architecture.md)

## Context

ADR-0004 chose FastAPI (Python) with PostgreSQL and asyncpg, organised as a modular monolith. No backend code existed when that decision was made; the repository still contains only the Next.js application (`apps/web`).

Fred (the maintainer) decided on 2026-11-06 to move the backend to **NestJS (TypeScript)** with **Prisma** (see [ADR-0012](0012-data-access-prisma.md)). The reasons given:

1. **Learning.** Fred is learning NestJS and Prisma and wants to learn them by building the Academy pilot backend.
2. **One language across web and API.** The web application is TypeScript. A TypeScript API removes a language boundary: shared validation vocabulary, one toolchain, one dependency ecosystem, and one set of linting/testing conventions.

What stays from ADR-0004 and the surrounding architecture, unchanged: modular monolith ([ADR-0002](0002-modular-monolith.md)), PostgreSQL as system of record ([ADR-0005](0005-postgresql-system-of-record.md)), explicit domain ownership, backend-authoritative authentication and authorisation ([ADR-0006](0006-authentication-and-authorization-model.md)), `/api/v1` URL versioning ([ADR-0007](0007-api-versioning.md)), and external providers behind explicit adapters.

### Trade-offs knowingly accepted

- **We are moving away from established practice in these docs.** FastAPI plus explicit SQL was the documented, reasoned direction. NestJS plus an ORM is a different house style, The architecture documents were rewritten for NestJS and Prisma on 2026-11-08; the mapping table below remains the reference for how ADR-0004's layering translates.
- **Learning on a pilot.** The first production-adjacent use of NestJS and Prisma by this team is the Academy pilot. Expect slower early delivery and some patterns to be revised after review.
- **Framework weight.** Nest brings decorators, a DI container and a module system. These are useful but easy to over-use; Nest's convenience must not erode the domain/infrastructure separation ADR-0004 wanted.
- **Python ecosystem proximity.** Future AI/data work is more natural in Python. If that becomes a real workload, it can be a separate adapter or service under [ADR-0009](0009-service-extraction-criteria.md); it is not a reason to avoid this decision now.

## Decision

Frixel Labs will build the backend API in **NestJS (TypeScript)** as a **modular monolith** in `apps/api` (npm workspace member, package `@frixel/api`).

### Mapping ADR-0004's layering onto Nest

| ADR-0004 layer | In NestJS |
|---|---|
| Routers / Controllers (transport) | Nest **controllers**: parse and validate input (DTOs + `ValidationPipe`), call one service method, shape the response. No business rules. |
| Application layer (use cases, transactions, authorisation needing context) | Nest **services** (`@Injectable()`): orchestrate a use case, own the transaction boundary, call repositories and domain functions. |
| Domain layer (rules independent of frameworks) | **Plain TypeScript classes and functions with no Nest decorators and no Prisma imports** (e.g. scoring, prerequisite evaluation, state transitions). Unit-testable without a container. |
| Repository / port interfaces + infrastructure adapters | **Repositories** (`@Injectable()` classes) that wrap Prisma. Services never call `PrismaService` directly except to open a transaction; queries live in repositories. |
| Cross-cutting (auth, validation, errors, logging) | Nest **guards**, **pipes**, **filters**, **interceptors**, and `nestjs-pino`. |

### Module boundaries

- `src/modules/identity` and `src/modules/academy` are separate Nest modules. A module exports **only** its public providers from its `*.module.ts`.
- Academy may use only what Identity exports (`SessionGuard`, `RolesGuard`, `@Roles()`, `@CurrentUser()`, `IdentityService.getUserSummary()`). It must not import Identity's repositories, DTOs, domain files or Prisma models.
- The boundary is enforced mechanically with ESLint `no-restricted-imports` between module folders, and by a test that proves the rule fails on a violating import.

### API

`/api/v1` via Nest URI versioning. OpenAPI via `@nestjs/swagger` (development only). Error envelope `{ "error": { "code", "message", "details?", "request_id" } }`. Health via `@nestjs/terminus`.

## Alternatives Considered

### Alternative 1: Keep FastAPI + asyncpg (ADR-0004)

Advantages: already documented and reasoned; explicit SQL; strong Python ecosystem for later AI work. Disadvantages: does not serve the maintainer's learning goal; second language and toolchain beside the TypeScript web app.

### Alternative 2: Express/Fastify with hand-assembled structure

Advantages: smaller framework surface. Disadvantages: module boundaries, DI, guards and pipes would be hand-rolled, which is less instructive for the stated learning goal and easier to get subtly wrong.

### Alternative 3: Next.js route handlers as the backend

Advantages: no separate service. Disadvantages: blurs the transport/application boundary ADR-0004 and ADR-0003 protect, and makes later extraction harder.

## Consequences

### Positive

- One language and toolchain across web and API.
- Nest's module system gives a first-class way to express and test domain boundaries.
- Guards, pipes and filters map cleanly onto ADR-0006 and the error/validation requirements.

### Negative

- Departure from documented FastAPI/raw-SQL practice; docs 06 and 08 are partially superseded.
- Team learning curve on a pilot.
- Decorator/DI magic can hide control flow if not documented; code comments must explain why.

### Neutral / Trade-offs

- Curriculum content that teaches FastAPI (for example a "Production FastAPI Engineering" path) is teaching material and is unchanged.

## Architectural Impact

Backend, developer workflow, testing (Jest + supertest), deployment (Node container). Data access is covered by ADR-0012.

## Related Architecture

- `../01-architecture/06-backend-architecture.md` (partially superseded)
- `../01-architecture/08-data-architecture.md` (partially superseded)
- `../04-product/academy/07-domain-model-and-delivery-plan.md`

## Related ADRs

- ADR-0002, ADR-0004 (superseded), ADR-0005, ADR-0006, ADR-0007, ADR-0012, ADR-0014, ADR-0015

## Review Conditions

Reconsider this decision if:

- Review of the pilot finds NestJS abstractions are obscuring domain logic or boundaries that ADR-0004 required to stay explicit.
- A workload (AI, data processing) needs a Python runtime and cannot sit behind an adapter.
- Nest or its core ecosystem packages become unmaintained or introduce a breaking cadence the team cannot absorb.
- Module boundaries cannot be kept clean using the lint rule and tests described above.

Reversal path: the domain layer has no framework imports and the HTTP contract is versioned, so a replacement framework could reuse domain logic and keep `/api/v1` stable.
