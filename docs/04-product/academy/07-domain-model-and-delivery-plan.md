# 07 - Domain Model and Delivery Plan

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


**Status:** Proposed  
**Priority:** P0

## 1. Purpose

Translate the Academy product into an initial domain boundary and a delivery sequence. This document is conceptual; it is not a final PostgreSQL schema, API contract, or implementation blueprint.

## 2. Module boundary

Academy is a domain module within the existing FastAPI modular monolith.

```text
Next.js Academy experience
          │ HTTPS
          ▼
       FastAPI
          │
          ├── Identity capability
          │     └── users, sessions, roles, permissions
          │
          └── Academy module
                ├── curriculum
                ├── enrolment/access
                ├── learning content references
                ├── progress
                ├── assessments
                ├── study sessions
                ├── journal
                └── learner support
          │
          ▼
      PostgreSQL
```

Identity owns accounts and authentication. Academy owns learning records and checks access through explicit application interfaces. Do not create Academy-specific password, account, or session tables that duplicate Identity.

The public web and authenticated Academy should remain routes within the primary Next.js application initially. The browser must not connect directly to PostgreSQL.

## 3. Conceptual Academy entities

| Concept | Responsibility | Notes |
|---|---|---|
| LearningPath | Curated route to an outcome | May reference multiple courses and dependencies |
| PathNode / Prerequisite | Connects topics and required prior knowledge | Keep the first roadmap mostly linear |
| Course | Enrollable unit of learning | Has publication state, outcomes, owner, and version |
| Module | Groups related lessons | Ordered within a course |
| Lesson | Primary learning unit | Has content, outcomes, resources, and optional assessment |
| ContentVersion | Identifies published content revision | Needed to interpret historical attempts correctly |
| Enrollment | Associates a learner with course access | Access rules are distinct from progress |
| LessonProgress | Tracks learner state for a lesson | Revisit must not erase completion history |
| Assessment | Defines a set of questions and rules | Version with published course content |
| Question / AnswerOption | Defines an assessment item | Scoring rules must be deterministic for auto-graded types |
| AssessmentAttempt | Records one learner attempt | Preserve answers, score, time, and content version |
| StudyPlan | Records an intended learning goal/session | Optional and lightweight |
| FocusSession | Records a focus/break timer session | Avoid second-by-second event storage |
| StudyTechniquePreference | Records a learner-selected technique | Editable; not a fixed learning-style label |
| JournalEntry | Stores private learner reflection | Learner-controlled and access-restricted |
| AIInteraction | Records an AI support interaction where enabled | Isolate by learner/course; define retention |
| MentorRequest / MentorSession | Tracks human support workflow | Only when mentoring is operational |

These concepts do not require one table per row immediately. Confirm cardinality, lifecycle, retention, and transactional requirements before defining the schema.

## 4. Important data distinctions

- **Enrolment is not progress.** A learner can have access without starting a lesson.
- **Progress is not mastery.** Completion indicates activity; assessments and practical work provide separate evidence.
- **Assessment definition is not an attempt.** Published questions and learner answers have different lifecycles.
- **Canonical content is not AI output.** Keep instructor-authored and generated material separate.
- **A study preference is not a learning identity.** Learners can change it at any time.
- **A human mentor session is not an AI conversation.** Use different permissions and lifecycle rules.

## 5. Content storage decision

The existing Frixel architecture separates editorial content from transactional data and keeps PostgreSQL as the transactional system of record.

For the first release, choose the simplest authoring workflow the current team can reliably operate:

- Version-controlled Markdown/MDX or another structured content format is suitable when engineering authors own the content and publish through Git.
- Database-backed authoring becomes justified when non-engineering authors, frequent curriculum changes, cohort-specific content, or editorial workflows require it.

Do not adopt or retain a dual-CMS arrangement solely because an older website blueprint proposed one. In particular, the previous Payload CMS + Velite proposal should be treated as an earlier option, not an established requirement. If a CMS is selected, document the actual division of responsibility and avoid storing the same course content in two systems.

Learner state such as enrolments, attempts, progress, study sessions, and journal entries belongs in PostgreSQL. Binary uploads, if introduced, belong in object storage with metadata and ownership recorded by the application.

## 6. API responsibility

The Next.js application owns presentation and user interaction. FastAPI owns authoritative business rules, authorization, validation, progress transitions, assessment scoring, and durable writes.

Potential resource areas (names are illustrative, not final contracts):

- learning paths and course catalogue;
- course enrolments;
- lesson content references;
- learner progress;
- assessments and attempts;
- study plans, sessions, and journal entries;
- AI support requests, when enabled.

Define exact routes, request schemas, response schemas, and error contracts when implementing each vertical slice. Follow the existing `/api/v1` API-versioning decision.

## 7. Recommended implementation sequence

### Slice 0 - Foundation

- Confirm existing app/repository structure and current minimal implementation.
- Establish Academy module ownership and Identity integration.
- Define course, module, lesson, and publication identifiers.
- Select the initial content-authoring workflow.
- Add migrations and tests for the first persistent Academy records.

**Done when:** a published course can be represented consistently and accessed only by an authorized learner.

### Slice 1 - Curriculum and learner navigation

- Render course catalogue and course detail.
- Render a learning path and basic roadmap.
- Enforce prerequisites and access rules.
- Add learner dashboard and resume position.

**Done when:** a learner can discover a course, access it, and navigate its published hierarchy.

### Slice 2 - Lesson reader and progress

- Build semantic lesson renderer.
- Apply notebook-inspired visual treatment.
- Add authored summaries and read-aloud.
- Record lesson progress and completion.

**Done when:** a learner can study and resume a lesson across refreshes/devices.

### Slice 3 - Assessment loop

- Add objective question types and deterministic scoring.
- Persist attempts and feedback.
- Integrate configured completion rules.

**Done when:** a learner can demonstrate understanding and review prior attempts.

### Slice 4 - Setup onboarding

- Publish tested environment guides required by the initial courses.
- Add OS selection and verification checkpoints.
- Test guides on clean machines.

**Done when:** a new learner can prepare the required environment using the published instructions.

### Slice 5 - Guided study

> **Updated by doc 11 (2026-11-06):** delivered in the first release (Academy v2) with the models in `apps/api/prisma/schema/academy.prisma`: LearnerPreference, StudyMethod, MethodTrial, StudySession, FocusBlock, JournalEntry, ReviewItem, MapTwig, SetupProgress, Competency, AccessRequest, Portfolio and capstone extensions. Data exposure rules: ADR-0017.

- Add study plan, technique preferences, focus timer, and journal.
- Test timer recovery in background tabs and mobile browsers.
- Keep all workflow steps optional.

**Done when:** learners can plan and reflect without being blocked from normal lesson navigation.

### Slice 6 - Assisted learning

- Validate recurring support needs.
- Add AI summaries or a course assistant only after source, access, evaluation, and cost controls are ready.
- Introduce human mentor request/booking only when there is capacity to fulfil it.

**Done when:** support demonstrably reduces learner friction without compromising correctness, privacy, or operations.

## 8. Cross-cutting engineering requirements

- Authorization is checked on every protected Academy operation.
- Course access is enforced on the server, not hidden only in the UI.
- Progress and assessment writes are transactional.
- Duplicate submissions are handled safely where retries could create duplicate attempts or events.
- Historical attempts retain the assessment/content version used.
- Journal and AI interaction data receive explicit access and retention rules.
- Important actions are observable without logging secrets or private learner content unnecessarily.
- Tests cover access boundaries, state transitions, scoring, and content-version behaviour.

## 9. Definition of first useful release

A real learner can sign in, find a path, enrol in or receive access to a course, follow its curriculum, read a lesson, use read-aloud when supported, complete a formative assessment, see explanatory feedback, and resume later with progress intact.

Everything else should be judged against whether it improves that loop.
---

## 10. Strategic update — November 2026

### Additional domain concepts for product delivery

The Academy needs a capstone/project domain in addition to course learning entities. Proposed concepts:

| Concept | Responsibility |
|---|---|
| CapstoneDefinition | Defines the project brief, level, intended outcomes, allowed scope, and assessment rubric. |
| LearnerProject | A learner's project instance and selected scope. |
| ProjectMilestone | An ordered or dependency-aware SDLC milestone. |
| MilestoneSubmission | A learner's submitted evidence and version. |
| Review | Reviewer feedback, rubric scores, decision, and revision request. |
| ProjectEvidence | Links, files, test output, diagrams, deployment details, or demonstration records. |
| ToolDecision | Learner's selected platform/tool, rationale, alternatives, and trade-offs. |
| ReleaseRecord | Version, deployment environment, release time, and release notes. |
| OperationsReview | Evidence of monitoring, maintenance, incident response, or post-release improvement. |

Keep project data within the Academy domain initially. External Git providers, hosting platforms, and CI systems should be integrations/adapters, not hard dependencies. Do not store provider credentials in learner-visible project records; use scoped OAuth or secure secret handling if integrations are introduced.

### Delivery-plan adjustment

Add the following work after the first reliable course/lesson/assessment loop:

1. Capstone definitions, project workspace, milestones, and evidence submissions.
2. Reviewer workflow and milestone rubrics.
3. Platform/tool selection guide and learner decision record.
4. Deployment evidence and final demonstration workflow.
5. Operations and maintenance milestone.

Do not start with a full project-management suite, Git hosting, production code sandbox, or automatic repository grading. First prove the workflow with manual links and structured evidence submissions.

### Architecture and trust boundaries

- Frontend restrictions are usability controls, not security controls.
- Backend authorization and validation govern project access, submissions, reviews, and assessment attempts.
- GitHub and hosting integrations are optional external adapters.
- Store immutable or versioned evidence references where auditability matters.
- Define retention and access rules for learner submissions and recordings before collecting them.
