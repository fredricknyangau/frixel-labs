# Contributions

## Solo Authorship

This project (**Frixel Academy**, a pilot-stage, free, invitation-only learning platform with no active learners) is a **solo submission by Fredrick Nyang'au**. There are no teammates; Fredrick Nyang'au designed, implemented, tested, and documented every part of the repository.

Git history shows two author names across commits because different local Git configurations were used on the same developer's machine — both identities belong to the same sole author:

- `fredricknyangau`: 194 commits on `main` (302 across all refs)
- `Fredrick Nyang'au`: 81 commits on `main` (88 across all refs)
- **Total on `main`:** 275 commits (390 across all refs), from `2026-08-24` (`d002e3e`) to `2026-11-15` (`e5ce0d7`, PR `#71`)

## What Was Built

| Area | Scope | Key Repository Paths |
|---|---|---|
| **Identity & Auth** | Invite-only learner onboarding, `argon2id` password hashing, `HttpOnly` cookie sessions, CSRF origin/header guard, staff TOTP MFA and step-up auth | `apps/api/src/modules/identity/`, `apps/api/src/core/http/csrf.guard.ts`, `apps/api/prisma/schema/identity.prisma` |
| **Academy Domain** | Curriculum publishing, sequential path-order locking, server-authoritative guided study session (`Plan → Focus → Check → Reflect → Done`), hint-first assessments, Leitner spaced review, 8-stage capstone & opt-in portfolio | `apps/api/src/modules/academy/`, `apps/api/prisma/schema/academy.prisma`, `apps/api/prisma/schema/academy-study.prisma`, `content/academy/` |
| **Web (`client/`)** | Next.js App Router learner workspace (Today dashboard, roadmap, merged lesson/session paged reader, focus timer, profile & Kenya DPA JSON data export) and public company/Academy marketing site | `apps/web/src/features/learn/`, `apps/web/src/features/study/`, `apps/web/src/features/profile/`, `apps/web/src/features/auth/`, `apps/web/src/features/home/`, `apps/web/src/app/` |
| **Admin Console** | Internal staff operations UI and backend endpoints for invites, enrolments, content publish runs, access requests, feedback triage, and audit logs | `apps/admin/src/app/(console)/`, `apps/api/src/modules/admin/` |
| **CI, Testing & Deployment** | Multi-stage API Dockerfile, local Docker PostgreSQL setup, GitHub Actions CI (`api`, `admin`, `web`), Vitest unit & Postgres-backed API e2e suites, Playwright + axe-core browser e2e suites | `.github/workflows/ci.yml`, `.github/workflows/academy-content.yml`, `apps/api/Dockerfile`, `docker-compose.yml`, `apps/api/test/`, `apps/web/e2e/` |

## Git Workflow & Review Process

- Feature, fix, and refactor branches merged into `main` via Pull Requests **`#1`–`#71`** (PRs `#1`–`#47` via merge commits; PRs `#48`–`#71` via squash merges).
- Conventional commit messages (`feat(...)`, `fix(...)`, `refactor(...)`, `test(...)`, `ci(...)`, `docs(...)`).
- Because this is a solo project, pull requests were **self-reviewed** (not peer-reviewed). AI coding assistants were used during development, with every change verified through automated unit/e2e test suites, strict TypeScript/ESLint module-boundary checks, and manual diff review.

## What I Would Do Next

1. **Onboard the first real pilot learners** (currently pilot-stage, free, invitation-only, no active learners) to gather real feedback on the guided study loop and finish technical review of the draft curriculum.
2. **Add Playwright e2e coverage in PATH mode (`/academy/*`)** — the Vercel production routing mode — alongside the existing HOST-mode CI suite.
3. **Close remaining backend hardening gaps:** add unit/e2e coverage for the exported `RolesGuard` (`apps/api/src/modules/identity/guards/roles.guard.ts`) and implement automated retention cleanup for sign-in attempt records.
