---
slug: review-an-ai-proposed-schema
title: "Review an AI-proposed schema"
estimated_minutes: 35
outcomes:
  - "Find and fix flaws in an AI-generated schema before code depends on it"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: review-ai-schema, outcomes: [0] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Free-tier databases that sleep or expire**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Find and fix flaws in an AI-generated schema before code depends on it.

## Planned content

- A planted AI schema for the chama tracker with float money, a missing foreign key, no UNIQUE on the M-Pesa reference and no owner column.
- Fix it and prove each fix with an insert that must fail.
- Row ownership: every query that reads member data filters by the signed-in member.
