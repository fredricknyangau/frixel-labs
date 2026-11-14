---
slug: money-time-and-phone-numbers
title: "Money, time and phone numbers"
estimated_minutes: 30
outcomes:
  - "Store Kenyan shilling amounts, timestamps and phone numbers in safe column types"
prerequisites_text: []
requires: []
review_status: draft
competencies:
  - { slug: model-money-time-phones, outcomes: [0] }
summary: |
  - Draft stub: the summary will be written with the lesson.
next_step: |
  Next: **Parameterised queries**.
---
::: warning Draft stub
This lesson is an outline. The full lesson has not been written yet, so there is nothing to study here.
:::

## What this lesson will cover

- Store Kenyan shilling amounts, timestamps and phone numbers in safe column types.

## Planned content

- Whole shillings as integers (or NUMERIC), never floating point; a worked rounding bug from an AI-generated schema.
- `timestamptz`, not `timestamp`, and why Nairobi time still needs a time zone.
- One normalised phone format (+254...) enforced with a CHECK, and when not to store the phone number at all.
