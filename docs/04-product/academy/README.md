# Frixel Academy Documentation

> **Partially superseded by [ADR-0011](../../02-adr/0011-backend-framework-nestjs.md) / [ADR-0012](../../02-adr/0012-data-access-prisma.md) (2026-11-06).**
> The backend is now NestJS + Prisma + PostgreSQL. The body below is retained for its architecture principles (module boundaries, layering, transactions, constraints) but its FastAPI / asyncpg specifics no longer apply. Read the mapping first.
>
> | Was (this document) | Now |
> |---|---|
> | FastAPI | NestJS (controllers = transport) |
> | Pydantic v2 schemas | DTO classes + `ValidationPipe` (`class-validator`), Zod for env and content |
> | Routers / dependencies | Controllers / guards / pipes |
> | Application services | Nest `@Injectable()` services |
> | Domain layer | Plain TypeScript, no Nest or Prisma imports |
> | Repositories over asyncpg + explicit SQL | Repositories over Prisma; raw SQL only via `$queryRaw`/`$executeRaw` (parameterised) |
> | asyncpg transactions | `prisma.$transaction(async (tx) => ...)` + `SELECT ... FOR UPDATE` where needed |
> | Hand-written migration files | Prisma Migrate, `--create-only`, reviewed and hand-edited SQL, forward-only |
> | Schema option A/B (data doc §8) | Option B chosen: Postgres schemas `identity` and `academy` (multiSchema) |
> | Redis where justified | Unchanged: not used in v1 |


> **Updated by doc 11 (2026-11-06):** [11 - Research, positioning and market gaps](11-research-and-positioning.md) is the build spec and overrides older docs where they conflict. Pomodoro/focus timer, method trials, session planning and the journal are in the first release; the handwriting fonts Kalam and Caveat are approved for the Academy; the Academy is free during the pilot.

> **Pilot path (2026-11-07):** the pilot is **Prompt Engineering: From Prompt to Production**, an original Frixel path (see [11 §5a](11-research-and-positioning.md)). PostgreSQL Foundations for Backend Engineers is a **proposed** path. Where older documents name PostgreSQL as the pilot, read this note first.

**Status:** Proposed product specification  
**Last reviewed:** 2026-11-04  
**Scope:** Frixel Academy learning experience, assessment, capstone delivery, and platform literacy

## Product direction

Frixel Academy is a current Frixel capability. It should operate as a **practical engineering learning environment** focused on developing independent engineering competence.

The intended learner outcome is not simply course completion. Learners should understand technical concepts, practise and retrieve knowledge, solve unfamiliar problems, use real engineering tools, and demonstrate their capability by shipping a product through an appropriate SDLC.

The central learning loop is:

```text
Goal → Plan → Understand → Retrieve → Practise → Build → Explain → Reflect → Review
```

The software-delivery loop is:

```text
Discover → Specify → Design → Build → Verify → Deploy → Operate → Improve
```

These are connected but distinct loops. Not every lesson must produce a capstone change, and not every project task requires a separate lesson.

## Documentation map

| # | Document | Decision area |
|---:|---|---|
| 00 | [Product brief](00-product-brief.md) | Positioning, learners, scope, outcomes, product principles |
| 01 | [Curriculum and roadmaps](01-curriculum-and-roadmaps.md) | Paths, courses, prerequisites, progression, curriculum-to-capstone mapping |
| 02 | [Lesson experience](02-lesson-experience.md) | Notebook-inspired reader, lesson structure, summaries, read-aloud |
| 03 | [Assessments and feedback](03-assessments-and-feedback.md) | Formative/graded assessment, integrity controls, feedback, capstone assessment |
| 04 | [Guided learning workflow](04-guided-learning-workflow.md) | Study planning, retrieval, spacing, practice techniques, focus sessions, reflection |
| 05 | [Developer environment onboarding](05-developer-environment-onboarding.md) | OS-specific setup and verification guides |
| 06 | [AI learning support and mentorship](06-ai-learning-support-and-mentorship.md) | AI literacy, tutor boundaries, human support |
| 07 | [Domain model and delivery plan](07-domain-model-and-delivery-plan.md) | Academy domain ownership, capstone entities, implementation sequence |
| 08 | [Feasibility and research](08-feasibility-and-research.md) | Competitive landscape, evidence, validation plan, constraints |
| 09 | [Engineering capstone framework](09-engineering-capstone-framework.md) | SDLC stages, evidence, rubrics, graduation requirements |
| 10 | [Engineering tools and platform selection](10-engineering-tools-and-platform-selection.md) | Tool literacy, selection criteria, reference stack, onboarding standards |
| 11 | [Research, positioning and market gaps](11-research-and-positioning.md) | **Build spec (overrides older docs):** positioning, Fred's 11 features, gaps G1-G11, notebook visual spec |

## Strategic decisions

- **Positioning:** practical engineering learning environment.
- **Differentiation hypothesis:** integrated development of independent engineering competence, not feature count or generic claims about projects, mentorship, AI, or African relevance.
- **Initial priority audience:** self-taught and early-career developers; provide a separate beginner on-ramp.
- **Teaching:** concept-first explanations, worked examples, retrieval, deliberate practice, reflection, and transfer.
- **Assessment:** measure reasoning, application, explanation, and ability to modify work. Browser copy/paste controls are deterrents, not security guarantees.
- **Capstone:** every complete software-engineering path culminates in a product shipped through an iterative SDLC and defended by the learner.
- **Platforms:** teach tool selection and trade-offs, not just click-by-click use of one vendor.
- **AI:** assistant that supports judgement; never a substitute for learner understanding.
- **Brand:** Inter (UI, Plain reading) and JetBrains Mono (code) remain. Kalam (lesson body) and Caveat (titles, notes, journal) are an approved Academy-only exception (doc 11 §4; `.claude/rules/frontend.md`).
- **Price:** free during the pilot (Fred, 2026-11-06). No pricing, payments or paywalls.

## Delivery sequence

### P0 - Foundations

- Academy domain boundary, identity integration, enrolment/access rules.
- Versioned course content and author/review/publish workflow.
- Course, module, lesson, progress, and assessment foundations.

### P1 - First useful learning loop

- Learning paths and a clear roadmap.
- Notebook-inspired lesson reader, accessible summaries, and browser read-aloud.
- Lesson completion and formative assessments with useful feedback.
- Essential developer setup guides for the first path.

### P1 - Capstone pilot foundation

- One capstone definition linked to one pilot path.
- SDLC milestones and evidence submissions.
- Manual review rubric and final learner walkthrough.
- Tool/platform decision record.

### Guided learning (moved into the first release by doc 11, 2026-11-06; was P2)

- Study planning, reflection journal, focus timer, learner-selected techniques.
- Review reminders and spaced practice where supported by course design.

### P3 - Assisted learning

- AI summaries and course-scoped tutor with grounding, authorization, usage controls, and evaluation.
- Human mentorship only when capacity and operating procedures exist.
- Deeper Git, CI, hosting, and monitoring integrations after manual capstone workflows prove useful.

## Architecture alignment

Retain the established Frixel architecture: one primary Next.js application, FastAPI API boundary, modular monolith initially, PostgreSQL system of record, and explicit domain ownership. Identity owns accounts/authentication; Academy owns learning and capstone data. External AI, speech, Git providers, hosting, and monitoring are adapters.

Do not introduce a separate LMS microservice, Kubernetes, a message broker, a full project-management suite, or production code-execution sandbox solely to satisfy conventional LMS expectations.

## Research and validation discipline

The competitive review is based on public pages accessed on 4 November 2026. Provider descriptions are self-published and can change. They do not prove what a competitor does not offer or independently validate marketing outcomes.

The educational studies cited in the research document provide useful evidence but do not prove Frixel's specific product design will improve learning. Validate with learner interviews, a small pilot, delayed recall, transfer tasks, capstone reviews, and post-release maintenance evidence.

## Working rule

Build one complete learning loop and one capstone pilot, test them with real learners, then expand. Documentation should guide implementation and record decisions; it should not become a substitute for building the Academy.
