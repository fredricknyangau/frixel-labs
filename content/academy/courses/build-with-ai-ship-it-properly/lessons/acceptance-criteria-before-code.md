---
slug: acceptance-criteria-before-code
title: Acceptance criteria before code
estimated_minutes: 25
outcomes:
  - Write acceptance criteria for a feature that cover the valid case, missing data, permissions and invalid changes of state
  - Rewrite a vague criterion so that a test can decide whether it passed
prerequisites_text: []
requires: [iterating-with-before-and-after]
review_status: draft
competencies:
  - { slug: write-acceptance-criteria, outcomes: [0, 1] }
summary: |
  - An **acceptance criterion** is one observable statement that must be true for the feature to count as done.
  - Write them **before** asking for code. Afterwards, you will be tempted to describe whatever the AI built.
  - Cover at least five kinds of case: **the valid case, missing or unknown data, someone without permission, an invalid change of state, and a repeat** of the same request.
  - **Given / When / Then** keeps each criterion testable: the starting state, the action, the result you can check.
  - If a test cannot decide whether a criterion passed, rewrite it.
next_step: |
  Next: **JSON your code validates**. When a model's output feeds your code, check it like any other untrusted input.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which is a testable acceptance criterion?
      options:
        - { text: "\"Given an order with status paid, when the owner marks it delivered, then its status is delivered and the change is logged with the owner's ID and the time\"", correct: true }
        - { text: "\"Marking orders as delivered should work well\"", why: "\"Work well\" cannot be checked by a test. It describes a feeling, not a result." }
        - { text: "\"The delivered feature is fast and user-friendly\"", why: "Neither \"fast\" nor \"user-friendly\" is defined, so any result can be argued either way." }
      hint: "Which one tells a test exactly what to set up, what to do and what to check?"
      explanation: A testable criterion names the starting state, the action and an observable result. Given / When / Then makes all three explicit.
      section: given-when-then
      outcomes: [1]
    - type: multiple_select
      prompt: You have written only the valid case for "mark an order as delivered". Which other cases does the lesson say you still need? Select all that apply.
      options:
        - { text: "The order does not exist", correct: true }
        - { text: "The person is not allowed to change orders", correct: true }
        - { text: "The order is already delivered or was cancelled", correct: true }
        - { text: "The button is green", why: "Colour is a design decision. It does not decide whether the feature behaves correctly." }
      hint: "Think about missing data, permission and the order's current state."
      explanation: Beyond the valid case you need missing data, permission, invalid changes of state and repeats. Those are where AI-written code most often goes wrong.
      section: the-cases-that-matter
      outcomes: [0]
    - type: debug_scenario
      prompt: |-
        An AI built "mark as delivered" from this one criterion:

        ```text
        When the owner marks an order delivered, its status becomes delivered.
        ```

        In testing, a cancelled order can be marked delivered, and so can an order in another shop. Why did this happen?
      options:
        - { text: "The criteria never said which orders may be delivered or who may do it, so the AI had no reason to check", correct: true }
        - { text: "The AI tool is broken", why: "It did what it was asked. Nobody asked it to reject cancelled orders or other shops' orders." }
        - { text: "Status changes cannot be tested", why: "They can: set up a cancelled order, try to deliver it, and check that it is refused." }
        - { text: "The database should have prevented it automatically", why: "A database enforces only the rules someone wrote into it. Nobody wrote this one down." }
      hint: "Which cases are missing from the criterion?"
      explanation: Code tends to do exactly what was specified and no more. Missing criteria for permission and invalid changes of state turn into missing checks.
      section: worked-example-mark-an-order-as-delivered
      outcomes: [0]
    - type: explain_why
      prompt: In your own words, why write acceptance criteria before asking an AI for code, rather than after?
      hint: "What happens to your judgement once you have seen working code?"
      explanation: Once code exists, it is easy to describe what it does and call that the requirement. Criteria written first are an independent standard you can test the code against, including the cases it forgot.
      section: why-criteria-come-first
      outcomes: [0, 1]
---
## Why criteria come first

::: retrieval Think first
You ask an AI for a feature, it builds something that runs, and then you write down what "done" means. What is the risk?

---

You will tend to describe what it built, including its gaps, and call that the requirement. Criteria written first are a standard the code has to meet.
:::

An **acceptance criterion** is one observable statement that must be true for a feature to count as done. Together, the criteria are the answer to "how will we know it works?"

Module 02 started with specifications for prompts. The same idea applies to features: write down what done means **before** you ask for any code. From now on, the course rule is simple: **no substantial code request without written criteria.**

::: margin Requirements are cheaper than rework
A missing case found while writing criteria costs a minute. The same case found by a user costs a bug report, a fix and a redeploy.
:::

## Given, When, Then

::: retrieval Think first
What three things must a test know to check a feature?

---

What to set up first, what action to take, and what result to look for. Given / When / Then names exactly those.
:::

Write each criterion in three parts:

- **Given** the starting state (an order that is paid, a signed-in owner).
- **When** the action (the owner marks it delivered).
- **Then** an observable result (the status is `delivered`, and the change is logged).

| Before | After | Why it's better |
|---|---|---|
| "Marking delivered should work." | "Given a paid order, when the owner marks it delivered, then its status is `delivered`." | A test can set it up and check it |
| "Only the right people can do it." | "Given a staff member from another shop, when they try to mark it delivered, then the request is refused and nothing changes." | Says who, what happens and what must not happen |
| "It shouldn't break if something's wrong." | "Given an order ID that does not exist, when anyone tries to mark it delivered, then the response is 'not found'." | Names the case and the response |

## The cases that matter

::: retrieval Think first
Name one case, other than the normal one, that a "mark as delivered" feature must handle.

---

For example: the order does not exist, it is already delivered, it was cancelled, or the person is not allowed to change it.
:::

For every feature, write criteria for at least these five kinds of case:

1. **The valid case.** The normal, happy path.
2. **Missing or unknown data.** The record does not exist, or a required value is empty.
3. **No permission.** The person is signed in but not allowed to do this to this record.
4. **Invalid change of state.** For example, delivering an order that was cancelled.
5. **A repeat.** The same request arrives twice (a double tap, a retry on a bad connection).

These are exactly the cases AI-written code most often leaves out, because nothing in a short request mentions them.

## Worked example: mark an order as delivered

A duka owner wants to mark WhatsApp orders as delivered. Before asking for code, the criteria:

```text
AC1  Given a paid order in my shop, when I mark it delivered,
     then its status is delivered and the change is logged with my ID and the time.
AC2  Given an order ID that does not exist, when I mark it delivered,
     then I get "not found" and nothing changes.
AC3  Given an order in another shop, when I mark it delivered,
     then I get "not found" (not "forbidden") and nothing changes.
AC4  Given a cancelled order, when I mark it delivered,
     then I get "cannot deliver a cancelled order" and nothing changes.
AC5  Given an order that is already delivered, when I mark it delivered again,
     then the response is the same as the first time and nothing is logged twice.
```

Each line can become a test in module 04. AC3 returns "not found" on purpose: saying "forbidden" would confirm that the order exists in someone else's shop.

::: tip Number them
Numbered criteria (AC1, AC2...) let your tests, your commits and your AI-use log refer to them precisely.
:::

## Try it

::: checkpoint Try it
Pick one feature of your capstone (for example, "record a contribution" for the chama tracker). Write at least five acceptance criteria in Given / When / Then form, one for each kind of case above. Save them in your repository as `docs/acceptance-criteria.md`. You will turn them into tests in module 04.
:::

::: project milestone=requirements
These criteria are the core of your capstone's requirements milestone. Reviewers check that each one is testable and that the five kinds of case are covered.
:::
