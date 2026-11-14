---
slug: migrations-without-losing-data
title: "Migrations without losing data"
estimated_minutes: 30
outcomes:
  - "Write and apply a migration that adds a column and a constraint to a table that already has rows"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: migrate-safely, outcomes: [0] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Review an AI-proposed schema**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Write and apply a migration that adds a column and a constraint to a table that already has rows.

## Planned content

- Add a NOT NULL column to a table with rows: the three-step way (add nullable, backfill, then constrain).
- Check the data survived; never edit a migration that has already been applied.
- What an AI tool tends to get wrong here (dropping and recreating a table).
