---
slug: tests-first-then-prompt
title: "Tests first, then prompt"
estimated_minutes: 40
outcomes:
  - "Write failing tests for valid, empty, invalid and unauthorised cases before accepting AI code"
  - "Check that no test was deleted, skipped or weakened after the AI change"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: test-first, outcomes: [0, 1] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Is that package real?**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Write failing tests for valid, empty, invalid and unauthorised cases before accepting AI code.
- Check that no test was deleted, skipped or weakened after the AI change.

## Planned content

- Red, green, review: write four failing tests for the record-contribution endpoint, then ask for the implementation.
- A real failure mode: an assistant told to make the tests pass weakens an assertion or skips a test.
- How to see this in the diff.
