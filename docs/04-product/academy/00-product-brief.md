# 00 - Frixel Academy Product Brief

**Status:** Proposed  
**Priority:** P0 / P1

> **Updated by doc 11 (2026-11-06):** study techniques, session planning, the journal and the focus timer are in the **first release** (see [doc 11](11-research-and-positioning.md) §2); the Academy is **free during the pilot**.

## 1. Purpose

Frixel Academy develops practical software-engineering capability through structured learning paths, technically rigorous lessons, deliberate practice, and feedback.

The Academy should help a learner answer five questions at any point:

1. What am I trying to become capable of?
2. What should I learn next?
3. What should I do during this study session?
4. Have I understood and applied the material?
5. What should I revisit or practise next?

The product is not successful merely because learners open lessons. It must help them make observable progress towards defined capabilities.

## 2. Product principles

1. **Outcome before content volume.** Every course and lesson has explicit learning outcomes.
2. **Practice is part of the lesson.** Reading alone is not treated as proof of understanding.
3. **Visible progression.** Learners can understand prerequisites, current position, and the next useful step.
4. **Learner agency.** Learners can choose study techniques and pacing without being assigned a fixed learning identity.
5. **Technical authenticity.** Examples, commands, projects, and architecture should reflect current engineering practice.
6. **Accessible by default.** Content must work with keyboard navigation, browser zoom, assistive technology, and reasonable mobile layouts.
7. **AI supports understanding.** AI must not become an unquestioned source of truth or a replacement for learner effort and instructor review.
8. **Small operational surface.** The first release should be maintainable by the current Frixel team.

## 3. Primary users

### New-to-tech learner

Needs clear prerequisites, vocabulary, and safe environment setup instructions. Must not be expected to understand a terminal, package manager, or Git workflow before the course teaches it.

### Early-career developer

Needs structured paths, practical exercises, code examples, feedback, and a clear route from fundamentals to production engineering.

### Practising developer

Needs focused advanced modules, deeper technical explanations, realistic projects, and the ability to review selected topics without following a beginner sequence.

### Instructor / curriculum author

Needs a reliable way to create, review, version, publish, and retire course material. Learner-facing AI must not publish unreviewed technical claims as canonical course content.

### Mentor

Needs enough learner context to make 1:1 support useful, while only receiving information the learner has deliberately shared or the role authorizes.

## 4. Core user journeys

### Public discovery

```text
Academy landing page
    → learning path
    → course overview
    → syllabus and prerequisites
    → enrolment / access request
```

### Authenticated learning

```text
Learner dashboard
    → active path
    → course
    → module
    → lesson
    → assessment
    → progress update
```

### Guided study session

```text
Set a learning goal
    → choose a study technique
    → start a focus session
    → study lesson content
    → practise / quiz
    → write a reflection
    → choose the next review action
```

The guided study session can be introduced after the basic lesson and assessment flow is reliable.

## 5. First-release scope

### Must have

- Course, module, lesson, and learning-path structure.
- Public course descriptions, learning outcomes, prerequisites, and syllabus.
- Enrolment/access checks using the central Identity capability.
- Authenticated learner dashboard with active courses and progress.
- Lesson reader with semantic text, code blocks, diagrams, and structured callouts.
- Author-written lesson summary or key-takeaways section.
- Mark lesson complete and persist progress.
- End-of-lesson assessment with clear feedback.
- Basic read-aloud using browser speech synthesis where supported.
- Setup instructions needed by the initial technical courses.

### Moved into the first release by doc 11 (2026-11-06)

- Learner-selected study techniques (3-session trials).
- Session planning and reflection journal.
- Configurable focus timer (12/25/50 min).
- Review queue for previously studied material (spaced review).

### Defer

- AI tutor with open-ended conversation.
- Automatic AI grading of arbitrary code or essays.
- AI-personalized learning paths.
- Live collaborative classrooms.
- Certificate issuing and verification.
- Payments, ISA calculations, and financing workflows. (The Academy is free during the pilot; no pricing or payment features. Doc 11, 2026-11-06.)
- Public social feeds, discussion forums, and peer ranking.

## 6. Out of scope for the initial Academy

The first release is not a general-purpose school management system, video streaming platform, code-hosting platform, or full virtual classroom. Do not build these capabilities because they appear in conventional LMS feature lists.

## 7. Success measures

Track a small set of product outcomes rather than collecting every possible event.

| Measure | What it tells us |
|---|---|
| Enrolment-to-first-lesson rate | Whether learners can move from access to action |
| First-lesson completion rate | Whether the learning experience is understandable |
| Assessment participation rate | Whether learners practise after studying |
| Assessment improvement across attempts | Whether feedback and review support understanding |
| Course/module progression | Whether learners advance through the curriculum |
| Return-to-learning rate | Whether learners come back after the first session |
| Setup-guide completion / reported blockers | Whether technical onboarding reduces environment friction |
| Learner feedback on lesson clarity | Whether authored content is understandable |

Do not optimize for time-on-page as a primary learning outcome. Long time on a lesson may mean meaningful study, confusion, or an unattended browser tab.

## 8. Content quality gate

A lesson should not be published until it has:

- measurable learning outcomes;
- prerequisites and required tools;
- accurate, tested examples and commands;
- a coherent explanation and worked example where appropriate;
- a practice activity or assessment when the outcome requires it;
- a summary or key takeaways;
- links to relevant setup instructions;
- a named owner/reviewer and review date.

For rapidly changing tools, content should name the tested versions and define when the guide must be reviewed.

## 9. Product boundary

The Academy owns learning paths, courses, modules, lessons, enrolments, assessments, attempts, learner progress, study sessions, and learning journal entries. Identity owns users, authentication, and platform roles. Content publishing and storage must follow the established content architecture; do not create a second user or identity store inside Academy.

Detailed conceptual entities and ownership are in [07 - Domain model and delivery plan](07-domain-model-and-delivery-plan.md).
---

## 10. Strategic update — November 2026

### Positioning and intended outcome

**Product identity:** a practical engineering learning environment.

**Primary promise:** Frixel Academy helps learners develop the understanding, judgement, habits, and practical capability to independently engineer and ship software products.

The Academy is not positioned as another course catalogue or as a promise of employment. Its intended outcome is demonstrated engineering competence. A learner should progress beyond following tutorials and become able to define a problem, reason about requirements, design a solution, build it, test it, deploy it, and maintain it.

Suggested public-facing message:

> Don't just learn how to write code. Learn how to think, build, debug, and engineer.

This positioning is an intended product direction, not a claim that the current implementation already delivers all of these outcomes.

### Initial audience priority

Prioritise:

1. Self-taught developers whose knowledge is fragmented and who need a coherent path and feedback.
2. Early-career developers who can build basic applications but need stronger engineering judgement and production practices.
3. Beginners entering technology, supported by a separate foundations and developer-environment on-ramp.

The first two segments offer a clearer initial problem to validate. Do not exclude beginners, but avoid designing the entire first release around a generic absolute-beginner experience.

### Differentiation: capability, not feature count

Do not claim that roadmaps, projects, mentorship, quizzes, AI assistance, or African-market relevance are unique to Frixel. Existing providers already offer several of these. Frixel's proposed differentiation is the integration of:

- technically deep, concept-first instruction;
- evidence-informed practice and reflection;
- feedback that develops reasoning rather than only marking answers correct or incorrect;
- real engineering tools and workflows;
- a staged SDLC capstone that culminates in a deployed and maintained product;
- assessment of whether the learner can explain and adapt their own work.

This is a strategic hypothesis. Validate it with learners and observed outcomes before using it as a strong market claim.

### Academy learning and product-delivery loop

The learning loop is:

```text
Set a goal → Plan → Understand → Retrieve → Practise → Build → Explain → Reflect → Review
```

The product-delivery loop is:

```text
Discover → Specify → Design → Build → Verify → Deploy → Operate → Improve
```

Course lessons should feed the learner's current project stage where appropriate. The Academy should not force every lesson into a capstone task when a focused exercise is a better learning activity.

### Capstone graduation principle

Every complete learning path should culminate in a product or substantial engineering artefact appropriate to its level. For software engineering paths, the learner must take a product through an iterative SDLC and ship a working release. Graduation requires evidence and an oral or recorded technical walkthrough, not merely a repository link or a passing quiz.

See [09 - Engineering capstone framework](09-engineering-capstone-framework.md).

### Updated success measures

Add outcome measures to the existing product metrics:

| Measure | What it tests |
|---|---|
| Independent task completion | Can the learner solve a new problem without following the lesson verbatim? |
| Delayed retention | Can the learner retrieve key concepts after a meaningful interval? |
| Transfer performance | Can the learner apply a concept in a changed scenario? |
| Capstone milestone acceptance | Can the learner produce evidence meeting an engineering milestone? |
| Deployment success | Did the learner ship a usable product to a real environment? |
| Technical defence | Can the learner explain, debug, and modify their own work? |
| Post-release maintenance activity | Can the learner respond to feedback or operational issues? |

Completion rates and time-on-page remain operational metrics, not proof of learning.
