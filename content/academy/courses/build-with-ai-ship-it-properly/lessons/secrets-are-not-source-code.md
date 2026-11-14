---
slug: secrets-are-not-source-code
title: "Secrets are not source code"
estimated_minutes: 30
outcomes:
  - "Move every secret into server-side environment variables and prove none is in Git history"
  - "Rotate a credential that has leaked"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: keep-secrets-out, outcomes: [0, 1] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Untrusted input and output**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Move every secret into server-side environment variables and prove none is in Git history.
- Rotate a credential that has leaked.

## Planned content

- Why a secret deleted in a later commit is still public, and why rotation is the only fix.
- `.env`, `.gitignore`, push protection and secret scanning on your Git host.
- Research: repositories using AI assistants leaked secrets more often than average in a 2025 industry analysis (quote its exact figure only after checking the source).
