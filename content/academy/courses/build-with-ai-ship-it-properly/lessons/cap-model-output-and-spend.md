---
slug: cap-model-output-and-spend
title: "Cap model output and spend"
estimated_minutes: 25
outcomes:
  - "Validate model output against a schema before it reaches the database or the page"
  - "Clamp tokens, timeouts and per-user spend on the server"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: cap-llm-spend, outcomes: [0, 1] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Personal data and Kenya's Data Protection Act**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Validate model output against a schema before it reaches the database or the page.
- Clamp tokens, timeouts and per-user spend on the server.

## Planned content

- Model output is untrusted input: schema-validate it, parameterise it, escape it.
- One user, one loop, one empty prepaid balance: server-side limits on tokens, time and requests.
- Never let the client choose the token limit.
