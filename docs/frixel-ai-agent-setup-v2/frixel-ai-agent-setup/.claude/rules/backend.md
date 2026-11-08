---
paths:
  - "apps/api/**/*.ts"
  - "apps/backend/**/*.ts"
  - "services/**/*.ts"
---

# Backend implementation rules

Apply only when the corresponding backend paths exist or are introduced by an approved task.

- Inspect the actual backend package layout and dependency manifest before coding.
- Follow the approved NestJS, PostgreSQL, and Prisma direction (ADR-0011, ADR-0012) where applicable.
- Use async/await consistently; never block the event loop with synchronous CPU or I/O work in request handlers.
- Keep controllers thin. Put use-case orchestration in services and business invariants in plain-TypeScript domain logic (no Nest or Prisma imports).
- Use parameterized SQL (Prisma client, or `$queryRaw`/`$executeRaw` tagged templates; never the `*Unsafe` variants) and explicit transaction boundaries.
- Validate at boundaries and return consistent, non-leaky error responses.
- Enforce authorization at the resource/action level.
- Test success, validation, authorization, conflict, and dependency-failure paths.
- Do not introduce a different ORM or new infrastructure without an explicit architecture decision. Modules may use another module only through its exported providers.
