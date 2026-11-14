# Academy content

Authoring format for Frixel Academy (ADR-0013). Content is **Markdown + YAML in Git**. The publish command validates it, renders it to HTML, and stores **immutable versions** in PostgreSQL. There is no CMS.

```bash
cd apps/api && npm run build
npm run cli -- publish-content --dry-run   # validate only
npm run cli -- publish-content             # validate, render, upsert versions (idempotent)
```

Publishing the same content twice creates nothing new. Changing a lesson creates a new lesson **version**; old versions (and the attempts scored against them) never change.

**Removing content (2026-11-14):** the CLI (and therefore the CI publish job) treats this directory as the complete content set. A path or course that is no longer here is marked `status: retired`: its rows, versions and learner attempts are kept, and it leaves the public catalogue. Nothing is deleted from the database. Removing a single lesson from a course that is still here is still refused.

## Layout

```text
content/academy/
  paths/<slug>/path.yaml
  courses/<slug>/course.yaml
  courses/<slug>/lessons/<lesson-slug>.md    # YAML front matter + Markdown body
  guides/<slug>.md                           # setup guide: YAML front matter + Markdown body
```

Slugs are lowercase-kebab-case and must match the folder / file name. Unknown keys are errors.

## path.yaml

`slug, title, summary, outcome, status, status_label?, owner, reviewer?, review_status, courses: [{slug, optional?}]`

## course.yaml

`slug, title, summary, outcomes[1..8], prerequisites_text[], requires_courses[], capstone_supports[]?, status, status_label?, owner, reviewer?, review_status, self_enrol, modules: [{slug, title, summary, lessons: [lesson-slug]}]`

- `capstone_supports`: SDLC stage keys this course supports (`discovery, requirements, design, development, verification, release, operations, evaluation`), shown on the public course and path pages (docs 01 §10).
- `status`: `draft | in_review | published | retired`. Only `in_review` and `published` appear in the public catalogue.
- `review_status`: `draft | in_review | approved`. Anything other than `approved` shows a visible **"Draft, under review"** banner to learners.

## Lesson file

```markdown
---
slug: tables-rows-and-keys
title: Tables, rows and keys
estimated_minutes: 25            # an ESTIMATE
outcomes:                        # 1-5 measurable outcomes (0-based index used by quiz questions)
  - Describe a table as rows and typed columns
prerequisites_text: []           # informational: knowledge/tools
requires: []                     # lesson slugs in THIS course that must be completed first
review_status: draft
setup_guide: postgresql-nodejs-ubuntu-24-04   # optional: slug of a guide in guides/, linked from the lesson prerequisites
summary: |                       # Markdown: author-written key takeaways
  - ...
next_step: |                     # Markdown: what to do next
  Next: **...**
quiz:                            # optional
  pass_mark: 80                  # percent
  attempts_allowed: 3            # optional; default unlimited
  shuffle: true                  # hint for the UI; scoring never depends on order
  questions:
    - type: single_choice        # single_choice | multiple_select | true_false
      prompt: Inline **Markdown** allowed
      options:
        - { text: "A", why: "The misconception behind choosing A." }   # shown when A is chosen wrongly
        - { text: "B", correct: true }
        - { text: "C" }
      hint: A hint or diagnostic question. Shown after a wrong attempt, BEFORE the answer.
      explanation: Revealed only after a second attempt, or when the learner asks to see the answer.
      section: heading-id        # id of a heading in this lesson (feedback links to it)
      outcomes: [0]              # which outcomes this question checks
    - type: true_false           # use `answer: true|false`, no options
      prompt: ...
      answer: false
      feedback_true: Why choosing True is a misconception.   # true_false only; feedback_false likewise
      hint: ...
      explanation: ...
      section: heading-id
      outcomes: [0]
---
## Academy v2 additions (doc 11)

**`competencies.yaml`** (content root): `competencies: [{ slug, title, job_task }]`. `job_task` is one sentence describing the real engineering task. When this file exists, every lesson must list `competencies: [{ slug, outcomes: [<0-based outcome indexes>] }]` and **every outcome must map to at least one competency** (publish fails otherwise). Competency links are replaced on each publish and are not part of a lesson's content hash.

**New question types** (in addition to `single_choice`, `multiple_select`, `true_false`):

- `debug_scenario`: put a code snippet (fenced block) and a "what's the cause?" in `prompt`; give 3-6 `options` with exactly one `correct`. Scored exactly like `single_choice`.
- `explain_why`: free text. **Never auto-scored**: no `options`, no `answer`. `explanation` is the model answer, shown after the learner writes their own, who then self-rates. Stored as reflection evidence, never as correctness. A quiz needs at least one auto-scored question.

Every question needs a `hint`; every **wrong option** needs `why` (the misconception behind it); `true_false` needs `feedback_true` or `feedback_false` for the wrong choice. The pilot-content test fails if any is missing.

**`paths/<slug>/path.yaml`** may add `proposed_modules: [{ title, outcomes: [..] }]`: modules planned but not written (outcomes only, no bodies), shown as "Proposed".

**`paths/<slug>/capstone.yaml`**: the client-style brief (`title`, `level`, `summary`, `brief: { fictional: true, client, problem, users, constraints, acceptance_criteria, milestones[8 stages], decision_record_template, ai_disclosure_template }`). `fictional: true` is required and the client must be clearly fictional. Published into `capstone_definitions.client_brief`.

**Pricing:** the Academy is free during the pilot. Content must not mention prices, payments or plans.

**Tables in lessons** (2026-11-07): worked prompt comparisons are plain Markdown tables headed `Before | After | Why it's better`. Lessons that cite facts end with a **Sources** section (official documentation only).

## Heading text becomes the id `heading-text`

Body in Markdown.
```

Validation rules (all enforced at publish; one failure rejects the whole publish):

- `single_choice`: 3-6 options, exactly 1 correct. `multiple_select`: 3-6 options, at least 2 correct, not all. `true_false`: `answer` and no options.
- Every quiz question's `section` must be a heading id in the lesson; every outcome must be checked by at least one question.
- `requires` must name existing lessons of the same course, with no cycles.
- Raw HTML in Markdown is **escaped, not rendered** (`html: false`).

## Feedback model (docs 03 §4, §10)

- After a **first wrong attempt** the learner sees "Not yet", the `why` of each wrongly chosen option, the `hint` and the `section` link, but **not** the correct answer or the `explanation` (the explanation usually states the answer).
- Answers and explanations open after a **second attempt** (or when all allowed attempts are used, or the quiz is passed), or when the learner presses "Show the answer". That press is recorded (`attempt_reveals`). The **server** enforces this; the client never receives the answer early.
- `hint` and `why` are optional in the schema but expected on every pilot question. They are inline Markdown.

## Notebook containers

```markdown
::: retrieval Think first          <!-- title optional; default "Think first" -->
Prompt shown immediately.

---

Explanation, hidden until the learner reveals it (a native <details>).
:::

::: margin Aside                   <!-- a margin note: right-hand column on wide screens, inline elsewhere -->
Short annotation.
:::

::: project milestone=design       <!-- "Apply this to your capstone" + a link to that milestone -->
What to do in the capstone.
:::
```

- `retrieval` **must** contain a `---` line (with blank lines around it) between prompt and explanation, or publishing fails. Use it at least once per lesson.
- `project milestone=<key>` must be one of the 8 SDLC keys. The key is stored on the lesson version and drives the roadmap's capstone track and the lesson's contextual link. A lesson stays independently understandable.
- All three render fixed markup; author text is escaped (`html: false`).

## Callouts

```markdown
::: definition Optional title
Text.
:::
```

Types: `definition`, `warning`, `example`, `tip`, `checkpoint`. They render as `<aside class="callout callout-<type>">` with a visible label, so meaning never depends on colour.

## Code blocks

Fenced blocks with a language (`sql`, `bash`, `json`, `ts`, `yaml`, `text`) are syntax-highlighted at publish time. Show **real** output: run every example before publishing and say which version produced it.

## Honesty rules

No invented learner counts, outcomes, testimonials, dates, prices, employment claims or mentor availability. Mark unreviewed material `review_status: draft`.

## Setup guides (docs 05)

`guides/<slug>.md`, front matter keys: `slug, title, summary, owner, reviewer?, review_status, last_verified? (YYYY-MM-DD), tested_versions[], platforms: [{id, label, verified, note?}]`. The reader shows an OS selector; only platforms with `verified: true` have steps, the others state plainly that they are not covered. Write the body following docs 05 §2 (who it is for, what is installed, steps with the *why*, expected output, readiness checklist, common failures, cleanup, how it was verified). Guides are published as immutable versions like lessons.
