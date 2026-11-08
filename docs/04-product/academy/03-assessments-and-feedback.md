# 03 - Assessments and Feedback

**Status:** Proposed  
**Priority:** P1

> **Updated by doc 11 (2026-11-06):** two question types are added: `debug_scenario` (scored deterministically) and `explain_why` (free text, never auto-scored, stored as reflection evidence). Missed questions enter a spaced review queue (Leitner boxes, 1/3/7/14/30 days). See doc 11 §3 (G5, G7).

## 1. Purpose

Assessments should help learners retrieve, apply, and check what they have learned. They are not merely a gate that turns a lesson card green.

## 2. Assessment placement

Each lesson may have a short formative assessment at the end. A course may also have module reviews and a final project or course assessment.

Recommended sequence:

```text
Study the concept
    → attempt a question or task without looking at the answer
    → receive feedback
    → review the explanation
    → retry or continue
```

Do not force a graded quiz after every small content section. Keep the assessment length proportional to the lesson outcomes.

## 3. First-release question types

Start with question types that are deterministic to score and straightforward to author:

- single choice;
- multiple select;
- true / false;
- short structured response where an instructor reviews the answer manually.

Add code-execution assessments only after a secure execution environment, isolation model, resource limits, and abuse controls have been designed. Do not execute learner code inside the NestJS API application process or the normal application container.

## 4. Feedback model

For automatically scored questions, feedback should include:

- whether the answer was correct;
- the correct answer or expected result;
- a concise explanation of why;
- a reference to the lesson section or resource that supports the explanation;
- a suggested next action where useful.

Avoid feedback that only says "wrong" or reveals the answer before a first attempt when the question is intended to test recall.

## 5. Attempts and scoring

A first implementation should support:

- multiple attempts where the course author allows them;
- per-attempt answers and score;
- attempt timestamp and assessment/content version;
- optional shuffle of answer options;
- clear retry rules;
- a passing threshold only where the learning outcome justifies one.

Do not silently overwrite previous attempts. Keep assessment history so learners and instructors can distinguish first-attempt understanding from improvement after feedback.

Avoid leaderboards, public rank, punitive streaks, and arbitrary time limits in the initial release. They are not required to assess engineering competence.

## 6. Retrieval, spacing, and interleaving

Use assessment design to encourage useful study behaviours:

- **Retrieval practice:** ask learners to recall an idea or choose an approach before showing the answer.
- **Spaced review:** allow a learner to revisit selected questions or concepts later rather than only repeating them immediately.
- **Interleaved practice:** mix related problem types when the learner has enough foundation to distinguish between them.

These are instructional design options, not guarantees. A recent 2026 meta-analysis in authentic primary and secondary classrooms found average positive effects for retrieval, distributed, and interleaved practice, but also found important moderators and boundary conditions. Frixel should test these approaches with its own technical courses and adult learners instead of assuming the same effect size applies directly.

## 7. Technical assessment policy

For the initial release:

- Auto-score objective question types using deterministic application logic.
- Keep instructor review for open-ended work.
- Treat a self-reported confidence rating as reflection data, not correctness evidence.
- Never let an AI model silently become the final authority on whether a learner passed.
- If AI feedback is introduced later, label it, retain the underlying submission, and provide a way to request human review for consequential results.

## 8. Assessment authoring quality

Every question must map to a lesson outcome. Authors should define:

- question prompt;
- question type;
- expected answer / scoring rule;
- explanation;
- linked lesson section or reference;
- attempt policy;
- content version.

Questions must be tested for ambiguous wording, multiple valid answers, accidental clues, and irrelevant complexity.

## 9. Acceptance criteria

- A learner can start and submit a lesson assessment.
- The system validates answer shape and performs deterministic scoring for supported question types.
- The learner receives explanatory feedback.
- Attempts remain historically available.
- Course progression follows explicit completion rules.
- Assessment errors do not erase submitted answers or previous attempts.
- All questions and controls are usable by keyboard and assistive technology.
---

## 10. Strategic update — November 2026

### Assessment integrity and copy/paste controls

Adopt the principle: **protect assessment integrity without restricting the learning process.**

Use three interaction policies:

| Context | Policy |
|---|---|
| Lesson content | Copying, text selection, code copying, and personal notes are allowed. |
| Practice exercises | Allow normal developer workflows unless the specific exercise is intended to test unaided recall. Explain any restriction. |
| Designated graded assessment | Apply proportionate restrictions, randomized variants, attempt controls, and event logging where justified. |

For designated assessment fields, the frontend may intercept copy, cut, paste, context-menu, drag/drop, and selected keyboard shortcuts. These are deterrents only. A browser cannot guarantee prevention: screenshots, OCR, developer tools, a second device, browser extensions, or external AI can bypass client-side controls. Do not describe the feature as cheat-proof or tamper-proof.

The backend is authoritative for attempt ownership, question assignment, timing, submission state, scoring, and allowed attempt count. Never trust a client-side score or timer as the source of truth. Store only the interaction events needed for a defined integrity purpose, document retention, and avoid invasive surveillance by default.

Accessibility is mandatory. Restrictions must not break keyboard navigation, screen readers, assistive technology, browser zoom, or legitimate access needs. Provide an accommodation path. Do not disable copying globally across the Academy.

### Assessment design that is resilient to answer copying

Prefer assessments that require application and reasoning:

- scenario-based questions with meaningful variation;
- explain-why prompts and short technical justifications;
- code tracing, debugging, and diagnosis;
- changed-input or transfer problems;
- practical submissions with tests and acceptance criteria;
- follow-up questions that probe the learner's submitted solution.

For code tasks, assess correctness, reasoning, tests, maintainability, security where relevant, and the learner's ability to explain and modify the solution. A copied answer may pass a simple output check; it should not automatically demonstrate competence.

### Feedback standard

Feedback should help the learner decide what to do next. Where possible, it should identify the misconception or reasoning error, provide a hint or diagnostic question, explain why an approach fails, and offer a new practice item. Avoid feedback that merely says “incorrect” or immediately reveals the full solution.

### Capstone assessment

The capstone is assessed against explicit milestone rubrics and evidence. A learner must explain and defend their work. Reviewers may ask the learner to debug a defect, modify a feature, interpret a query plan, explain a security decision, or justify a deployment choice. The goal is to verify understanding, not to create an adversarial oral examination.
