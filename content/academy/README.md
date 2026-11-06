# Academy content

Authoring format for Frixel Academy (ADR-0013). Content is **Markdown + YAML in Git**. The publish command validates it, renders it to HTML, and stores **immutable versions** in PostgreSQL. There is no CMS.

```bash
cd apps/api && npm run build
npm run cli -- publish-content --dry-run   # validate only
npm run cli -- publish-content             # validate, render, upsert versions (idempotent)
```

Publishing the same content twice creates nothing new. Changing a lesson creates a new lesson **version**; old versions (and the attempts scored against them) never change.

## Layout

```text
content/academy/
  paths/<slug>/path.yaml
  courses/<slug>/course.yaml
  courses/<slug>/lessons/<lesson-slug>.md    # YAML front matter + Markdown body
```

Slugs are lowercase-kebab-case and must match the folder / file name. Unknown keys are errors.

## path.yaml

`slug, title, summary, outcome, status, status_label?, owner, reviewer?, review_status, courses: [{slug, optional?}]`

## course.yaml

`slug, title, summary, outcomes[1..8], prerequisites_text[], requires_courses[], status, status_label?, owner, reviewer?, review_status, self_enrol, modules: [{slug, title, summary, lessons: [lesson-slug]}]`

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
        - { text: "A" }
        - { text: "B", correct: true }
        - { text: "C" }
      explanation: Shown only AFTER the learner submits.
      section: heading-id        # id of a heading in this lesson (feedback links to it)
      outcomes: [0]              # which outcomes this question checks
    - type: true_false           # use `answer: true|false`, no options
      prompt: ...
      answer: false
      explanation: ...
      section: heading-id
      outcomes: [0]
---
## Heading text becomes the id `heading-text`

Body in Markdown.
```

Validation rules (all enforced at publish; one failure rejects the whole publish):

- `single_choice`: 3-6 options, exactly 1 correct. `multiple_select`: 3-6 options, at least 2 correct, not all. `true_false`: `answer` and no options.
- Every quiz question's `section` must be a heading id in the lesson; every outcome must be checked by at least one question.
- `requires` must name existing lessons of the same course, with no cycles.
- Raw HTML in Markdown is **escaped, not rendered** (`html: false`).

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
