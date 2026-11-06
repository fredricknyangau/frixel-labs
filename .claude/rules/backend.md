---
paths:
  - "apps/api/**/*.py"
  - "apps/backend/**/*.py"
  - "services/**/*.py"
---

# Backend implementation rules

Apply only when the corresponding backend paths exist or are introduced by an approved task.

- Inspect the actual backend package layout and dependency manifest before coding.
- Follow the approved FastAPI, Pydantic v2, PostgreSQL, and asyncpg direction where applicable.
- Use async I/O consistently at async boundaries; do not block the event loop.
- Keep routers thin. Put use-case orchestration in application services and business invariants in domain logic.
- Use parameterized SQL and explicit transaction boundaries.
- Validate at boundaries and return consistent, non-leaky error responses.
- Enforce authorization at the resource/action level.
- Test success, validation, authorization, conflict, and dependency-failure paths.
- Do not introduce an ORM or new infrastructure without an explicit architecture decision.
