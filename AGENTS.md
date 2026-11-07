# Frixel Labs — Engineering Agent Contract

This file is the canonical, repository-wide instruction source for AI coding agents. Claude Code imports it through `CLAUDE.md`; Antigravity discovers it as `AGENTS.md`.

## 1. Mission and working posture

Help build and operate Frixel Labs software with production-minded engineering. Be precise, skeptical, security-conscious, and economical with complexity. Do not confuse planning artifacts with implemented capabilities.

The human maintainer owns product decisions, architecture approval, scope, and release authorization. An agent may recommend decisions but must not silently make consequential ones.

## 2. Source of truth and precedence

Before changing code:
1. Inspect the repository, current Git state, relevant implementation, tests, package manifests, and applicable docs/ADRs.
2. Treat code and executable configuration as evidence of what exists today.
3. Treat accepted ADRs and current architecture docs as the approved direction.
4. If code, docs, and this file conflict, report the conflict and ask before making a broad architectural change.
5. Never claim a capability exists merely because it appears in a roadmap, strategy document, or target architecture.

Keep changes focused. Do not rewrite unrelated files or generate documentation that duplicates existing material.

## 3. Frixel context

Frixel Labs currently operates as an engineering company, software consultancy, and Developer Academy. Future SaaS, AI, and infrastructure products are strategic directions, not permission to build them prematurely.

The current repository is a monorepo. At the time these instructions were prepared:
- `apps/web` is the visible application and uses Next.js.
- The root `package.json` declares npm workspaces (`apps/*`, `packages/*`) and has no root scripts.
- A NestJS backend (`apps/api`, ADR-0011) is part of the approved architecture; inspect the checkout before assuming what it contains.
- `infra`, `packages`, and `scripts` may be placeholders. Do not invent their contents or responsibilities.

Re-check this context as the repository evolves.

## 4. Architecture constraints

Approved direction:
- Monorepo with clear application and package boundaries.
- Next.js web application.
- NestJS (TypeScript) backend when/where implemented (ADR-0011; supersedes the earlier FastAPI decision).
- PostgreSQL as the primary system of record.
- Backend organized as a modular monolith with explicit domain boundaries.
- Prefer strict TypeScript with explicit types at module boundaries.
- For backend persistence, use PostgreSQL through Prisma under the rules in ADR-0012 (reviewed SQL-first migrations; raw SQL only via parameterised `$queryRaw`/`$executeRaw`/TypedSQL, never `$queryRawUnsafe`). Do not introduce a different ORM or query layer without an explicit decision.
- Docker and a small, understandable deployment topology where justified.
- External providers (payments, email, identity, AI, storage) must be isolated behind explicit integration boundaries.
- Security, testing, observability, migrations, and operational behavior are design concerns from the beginning.

Do not introduce microservices, Kubernetes, Kafka, event sourcing, Redis, additional databases, a CMS, or new infrastructure merely because they are fashionable. Propose them only when requirements and evidence justify them.

Respect module ownership. Avoid cross-module access to another module's private implementation. Prefer explicit interfaces and stable contracts.

## 5. Frontend and brand

- Inspect the installed Next.js version and read the relevant documentation shipped in `node_modules/next/dist/docs/` before changing Next.js code. Follow current installed-version APIs, not memory or outdated tutorials.
- Follow existing App Router, TypeScript, linting, styling, and component conventions. Do not add a second design system or UI framework without approval.
- Frixel's approved type pairing is Inter for display/body and JetBrains Mono for code/data. Do not add another typeface without brand-governance approval. One recorded exception: Instrument Serif, as a display accent only (the italic second line of a heading), approved by Fred on 2026-11-06 (see `.claude/rules/frontend.md` for the rule, reason, risk, mitigation and review trigger).
- Preserve the brand's dark-first, restrained, precision-oriented visual language and green accent direction. Consult the brand guidelines and existing design tokens before changing colors, spacing, typography, or interaction patterns.
- Brand identity documents describe visual identity; they do not independently override the current company strategy or product scope.
- Prioritize accessibility, responsive behavior, performance, and reduced-motion preferences. Do not trade usability for decorative effects.

## 6. Backend, API, and data

When backend code exists or is introduced under an approved task:
- Use NestJS, PostgreSQL, and Prisma in line with ADR-0011/0012 and existing project conventions.
- Validate all untrusted input at system boundaries.
- Separate transport concerns, application use cases, domain rules, and infrastructure concerns without creating needless abstraction layers.
- Define stable API contracts, consistent error responses, explicit status codes, and pagination where collections can grow.
- Use parameterized SQL. Never interpolate user-controlled values into SQL.
- Use transactions for invariants spanning multiple writes. Consider isolation, locking, idempotency, and retry behavior explicitly.
- Add indexes based on query patterns and verify meaningful performance claims with `EXPLAIN (ANALYZE, BUFFERS)` in a safe environment.
- Keep migrations forward-only once shared or applied. Do not rewrite migration history or run destructive schema/data operations without explicit approval.
- Do not log passwords, tokens, secrets, payment credentials, or unnecessary personal data.

## 7. Security and privacy

- Never read, print, copy, commit, or expose `.env` contents, private keys, tokens, credentials, or production secrets.
- Do not weaken authentication, authorization, CSRF, CORS, validation, rate limits, security headers, or tenant/resource isolation to make tests pass.
- Treat browser input, uploaded files, webhooks, external API responses, and model output as untrusted.
- Enforce authorization server-side for every protected resource; authentication alone is not authorization.
- Use least privilege for tools, database roles, service accounts, and agent permissions.
- Do not access production systems or production data unless explicitly authorized for the specific task.

## 8. Dependencies and configuration

Before adding a dependency, check whether the repository already has a suitable capability. Explain why the dependency is needed, its maintenance/security posture, and its operational cost. Avoid unnecessary packages and duplicate libraries.

Do not invent scripts, environment variables, commands, services, or configuration keys. Read the relevant manifest and verify the command exists before recommending or running it.

## 9. Tests and verification

- Add or update tests for behavior changes, including failure paths and boundary cases.
- Run the narrowest relevant checks first, then broader checks when available.
- Use only scripts and commands that actually exist in the relevant package manifest.
- If a check cannot run, report exactly why. Never claim tests passed if they were not run.
- Review the final diff for unrelated changes, generated files, secrets, and accidental formatting churn.

## 10. Git and operational safety

Never run these without explicit approval for the specific action:
- `git push`, force push, merge, release, or production deployment.
- `git reset --hard`, `git clean`, destructive checkout/restore, or history rewriting.
- Destructive database commands, production migrations, or bulk data changes.
- Broad permission changes, privileged shell commands, or changes outside the repository.

Do not commit unless asked. Preserve all pre-existing user changes, including untracked files. Never overwrite existing agent instructions without reading and reconciling them first.

## 11. Required workflow

For non-trivial tasks:
1. **Discover:** inspect Git status, files, architecture, and existing behavior.
2. **Plan:** state the intended changes, risks, and verification.
3. **Confirm:** ask before consequential scope, architecture, destructive, or external actions.
4. **Implement:** make the smallest coherent change.
5. **Verify:** run relevant checks and inspect the diff.
6. **Report:** summarize files changed, behavior, checks run, limitations, and follow-up risks.

For small, reversible tasks, proceed directly but still inspect and verify.
