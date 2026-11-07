# 01 - Curriculum and Roadmaps

**Status:** Proposed  
**Priority:** P0 / P1

## 1. Purpose

Define a curriculum model that lets learners move from a goal to a sequence of courses and practical outcomes. The roadmap should provide orientation, not become a complex visual graph editor.

## 2. Curriculum hierarchy

Use the following default hierarchy:

```text
Learning Path
  └── Course
       └── Module
            └── Lesson
                 ├── Learning outcomes
                 ├── Content
                 ├── Resources
                 ├── Practice
                 └── Assessment
```

### Learning path

A curated route towards a role, capability, or defined outcome. Examples might include Backend Engineering Foundations or Production FastAPI Engineering.

A path may reference one or more courses and should communicate the expected starting point, prerequisites, and intended outcome.

### Course

A coherent unit that can be discovered, described, enrolled in, and completed independently. A course has an owner, status, outcomes, prerequisites, estimated effort, and a curriculum version.

### Module

A meaningful grouping of related lessons. Modules should represent a concept or capability, not arbitrary page counts.

### Lesson

The smallest primary learning unit. Each lesson has one or more measurable outcomes and a defined next action.

## 3. Roadmap experience

Use roadmap.sh as inspiration for the combination of role-based and skill-based maps, clickable topics, curated resources, and progress tracking. Do not copy its visual design, taxonomy, or content. Frixel's roadmap must represent Frixel-authored curriculum and reviewed dependencies.

A learner should be able to:

- see the full path at a useful level of detail;
- distinguish completed, in-progress, available, and locked topics;
- open a node to see its outcome, prerequisites, estimated effort, and linked learning material;
- understand why a topic is recommended next;
- see where optional branches exist;
- continue from the last meaningful position.

### Node states

| State | Meaning |
|---|---|
| Not started | Available, but no learner progress is recorded |
| In progress | Learner has started the linked course or topic |
| Completed | Completion criteria have been met |
| Locked | Required prerequisite or access condition is not met |
| Optional | Useful extension, not required for the main path |

Use text and icons in addition to colour. A colour-only state is not acceptable.

## 4. Sequencing and prerequisites

Represent prerequisites explicitly. A prerequisite may refer to another course, module, lesson, or a declared competency.

For the first release:

- keep the main path mostly linear;
- allow limited optional branches;
- avoid a general-purpose graph editing interface;
- do not let learners accidentally mark locked prerequisite content as complete;
- let an instructor override a prerequisite only through a documented administrative action.

A graph model can support future paths, but the learner UI should remain understandable on a phone and with keyboard navigation. Provide a list/outline representation as an equivalent to the visual roadmap.

## 5. Curriculum authoring requirements

Each published item should contain:

- stable identifier and human-readable slug;
- title and concise description;
- learning outcomes;
- prerequisites;
- estimated effort, clearly labelled as an estimate;
- content version and publication status;
- owner and reviewer;
- links to lessons, resources, exercises, and assessments.

Do not use completion percentages as a substitute for competency. Progress is a navigation aid; assessment evidence is a separate signal.

## 6. Content versioning

Published course material changes over time. A learner's historical attempt should remain associated with the lesson/assessment version they actually used.

For the initial implementation, version the authored content in Git or through the chosen content-management workflow. Persist a stable published version identifier with assessment attempts and progress events where a content change could affect interpretation.

Do not implement a complex branching curriculum version engine until multiple active versions or cohorts make it necessary.

## 7. Acceptance criteria

- A learner can identify the intended outcome of a path and a course before enrolling.
- A course can contain modules and lessons in a deliberate order.
- Prerequisites are visible and enforced consistently.
- Roadmap states are understandable without colour.
- Every roadmap node has an accessible list/outline equivalent.
- A learner can resume from the last incomplete lesson.
- A content update does not silently rewrite the meaning of a historical assessment attempt.
---

## 10. Strategic update — November 2026

### Curriculum-to-capstone alignment

Learning paths should identify the practical product or engineering artefact learners will progressively build. Each course should state which capstone competencies it supports, but the capstone must not become a rigid sequence that blocks conceptual learning.

For software engineering paths, map curriculum outcomes to SDLC capabilities:

| SDLC capability | Example learning areas |
|---|---|
| Discovery and requirements | User research, problem framing, user stories, acceptance criteria, scope control |
| Design | Data modelling, API contracts, UX flows, architecture, security and trade-offs |
| Development | Language/framework fundamentals, Git, code structure, collaboration |
| Verification | Unit, integration, API, security and performance testing |
| Release | Linux, Docker, environment configuration, CI/CD, domains, TLS |
| Operations | Logs, monitoring, backups, incident handling, maintenance |
| Improvement | User feedback, prioritisation, refactoring, iteration |

The roadmap should show both learning progression and project milestones. Do not represent every project task as a prerequisite node; keep the visual roadmap legible and expose detailed deliverables in the capstone workspace.

### First recommended pilot path

> **Updated 2026-11-07:** the pilot is now **Prompt Engineering: From Prompt to Production** (see [11 §5a](11-research-and-positioning.md)). PostgreSQL Foundations for Backend Engineers, described below, is a **proposed** path and stays in the repository.

A strong initial technical pilot is **PostgreSQL Foundations for Backend Engineers**. It should progress from relational thinking and data modelling through SQL, joins, aggregation, constraints, transactions, indexes, query execution, query-plan interpretation, and database integration with an API. Its capstone component should require learners to design and operate a database-backed application and explain its data model and query decisions.

This is a proposed pilot, not a locked curriculum commitment. Validate demand, learner prerequisites, and authoring capacity before publishing it.
