---
slug: authentication-is-not-authorization
title: "Authentication is not authorization"
estimated_minutes: 30
outcomes:
  - "Enforce per-record authorization on every data route"
  - "Prove it with a test that uses another user's ID"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: enforce-authorization, outcomes: [0, 1] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Prompt injection and tool boundaries**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Enforce per-record authorization on every data route.
- Prove it with a test that uses another user's ID.

## Planned content

- Signed in is not the same as allowed: the classic "change the ID in the address" bug.
- Filter by owner in the query, return 404 rather than 403 for someone else's record, and test it.
- Why AI-generated routes often check that a user is signed in and stop there.
