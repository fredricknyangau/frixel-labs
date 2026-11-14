---
slug: verify-before-you-trust
title: Verify before you trust
estimated_minutes: 30
outcomes:
  - Write a precise question that gives an AI tool enough context to be checked
  - Verify an AI answer with documentation and a test before using it
  - Decide when not to use AI, and disclose when you did
prerequisites_text:
  - "Optional: PostgreSQL 16 and psql. The worked example shows its real output, so you can follow it by reading"
requires: []
review_status: draft
setup_guide: postgresql-nodejs-ubuntu-24-04
competencies:
  - { slug: ask-precise-questions, outcomes: [0] }
  - { slug: verify-ai-output, outcomes: [1] }
  - { slug: disclose-ai-use, outcomes: [2] }
summary: |
  - AI tools produce **plausible** answers, not guaranteed-correct ones. You stay responsible for what you ship.
  - A good question states the **context**, the **goal**, the **constraints** and what a **correct** answer looks like.
  - **Verify**: read the official documentation, run a test, and try to break it. If you cannot check it, do not ship it.
  - Do not use AI where you could not tell a wrong answer from a right one, or where you must not share the data.
  - **Disclose** what you used it for and what you checked.
next_step: |
  Next: **Predict, then run**. Read AI-written code before you execute it, and find out what you actually understood.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: An AI tool gives you a confident answer to a technical question. What is the right way to treat it?
      options:
        - { text: "As a draft to check against documentation and a test", correct: true }
        - { text: "As correct, because it sounded confident", why: "Confidence in the wording says nothing about whether the answer is right." }
        - { text: "As wrong, because AI is always unreliable", why: "It is often useful. The point is to check it, not to dismiss it." }
        - { text: "As correct if it compiles", why: "Code can compile and still be wrong. A test checks behaviour." }
      hint: "Which choice lets you find out whether it is right?"
      explanation: Treat AI output as a draft. Confidence is not evidence; documentation and a test are.
      section: treat-answers-as-drafts
      outcomes: [1]
    - type: single_choice
      prompt: Which question is easiest to check?
      options:
        - { text: "\"Fix my database.\"", why: "There is no context, goal or expected result, so there is nothing to check an answer against." }
        - { text: "\"On PostgreSQL 16, write a query returning learners with no email. Show how to test it with two NULL rows.\"", correct: true }
        - { text: "\"Make my SQL better.\"", why: "\"Better\" is not defined, so any answer can be defended." }
      hint: "Look for the version, the goal and a way to test."
      explanation: The checkable question names the system and version, the goal, and how to test the answer.
      section: ask-precise-questions
      outcomes: [0]
    - type: true_false
      prompt: If AI-generated code passes your tests, you no longer need to understand it.
      answer: false
      feedback_true: "Tests only cover what you thought to test. You are still responsible for code you cannot explain."
      hint: "Who answers for the code in a review or when it fails in production?"
      explanation: Passing tests is necessary, not sufficient. You must be able to explain the code, since you are responsible for it.
      section: treat-answers-as-drafts
      outcomes: [1, 2]
    - type: multiple_select
      prompt: When should you avoid pasting something into an AI tool? Select all that apply.
      options:
        - { text: "Passwords, API keys or other secrets", correct: true }
        - { text: "Real users' personal data", correct: true }
        - { text: "A short, invented example that shows your problem", why: "A small invented example is the safe way to ask." }
        - { text: "A public error message with the sensitive parts removed", why: "Removing the sensitive parts first is the right habit." }
      hint: "Which items could harm someone if they left your machine?"
      explanation: Never share secrets or real personal data. Use small invented examples, and remove sensitive values from errors.
      section: when-not-to-use-ai
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        An AI tool suggests this query to find learners with no email, and you run it on a table where two rows have a NULL email:

        ```sql
        SELECT count(*) FROM learners WHERE email = NULL;
        ```

        It returns `0`. What is the cause?
      options:
        - { text: "`= NULL` is never true, because NULL is unknown. The query should use `IS NULL`", correct: true }
        - { text: "The learners table is empty", why: "Two rows have a NULL email. Another query finds them." }
        - { text: "`count(*)` skips rows that contain NULL", why: "`count(*)` counts rows. It is `count(column)` that skips NULLs." }
        - { text: "The AI tool is using a different SQL dialect", why: "`= NULL` returns nothing in PostgreSQL and in standard SQL. This is a mistake, not a dialect difference." }
      hint: "Is an unknown value equal to anything, including another unknown?"
      explanation: Comparing anything to NULL with `=` gives unknown, never true. Use `IS NULL`. A test with two NULL rows catches this immediately.
      section: worked-example-checking-a-suggested-query
      outcomes: [1]
    - type: explain_why
      prompt: In your own words, why is "it ran without an error" not enough to trust AI-generated code?
      hint: "Think about the query in the worked example. Did it error?"
      explanation: Running without an error only shows the code is valid, not that it does what you intended. The `= NULL` query ran fine and returned the wrong answer. A test with known data, plus the documentation, shows whether the behaviour is right.
      section: treat-answers-as-drafts
      outcomes: [1]
---
## Treat answers as drafts

::: retrieval Think first
A colleague gives you an answer with total confidence. What would you do before relying on it? Does that change if the colleague is a tool?

---

You would check it: read the source, try it, ask for the reasoning. A tool's confident tone is no more evidence than a colleague's, so the same checks apply.
:::

AI tools generate text that *looks like* an answer. Sometimes it is right, sometimes subtly wrong, and the wording sounds the same either way. You are responsible for what you ship, so treat every answer as a **draft** that you check.

::: definition Verify
To **verify** is to find out whether something is true by an independent check: the official documentation, a test with known data, or a run you can observe. Reading the answer again is not verifying.
:::

::: margin Same standard
Hold AI output to the standard you would apply to code from a stranger on the internet.
:::

## Ask precise questions

::: retrieval Think first
List three things a stranger would need to know before they could answer "my query is slow" usefully.

---

For example: the database and version, the query and table shapes, what "slow" means, and what you have tried. The same details make an AI answer far easier to check.
:::

A good question has four parts:

1. **Context:** the system and version (for example PostgreSQL 16) and the relevant, *invented or anonymised* data.
2. **Goal:** what you are trying to achieve, in one sentence.
3. **Constraints:** what must not change or what you cannot use.
4. **Correct looks like:** how you will know the answer works, such as an example input and the output you expect.

The fourth part matters most. If you cannot say what a correct answer looks like, you cannot check one.

## Worked example: checking a suggested query

*Run on PostgreSQL 16.15 (the `postgres:16` Docker image).*

You ask for a query that finds learners with no email. The tool suggests:

```sql
SELECT count(*) FROM learners WHERE email = NULL;
```

It runs without an error. Do you trust it? Build a tiny test with known data: one learner with an email and two without.

```sql
CREATE TABLE learners (id integer PRIMARY KEY, email text UNIQUE, display_name text NOT NULL);
INSERT INTO learners VALUES (1, 'ada@example.com', 'Ada'), (2, NULL, 'Guest A'), (3, NULL, 'Guest B');
SELECT count(*) FROM learners WHERE email = NULL;
```

```text
 count
-------
     0
(1 row)
```

You know two rows have no email, so `0` is wrong. The documentation for comparison and NULL explains why: `= NULL` is unknown, never true. The fix:

```sql
SELECT count(*) FROM learners WHERE email IS NULL;
```

```text
 count
-------
     2
(1 row)
```

::: tip The test came first
You knew the right answer before you ran anything, because you built the data. That is what made the check possible.
:::

## When not to use AI

::: retrieval Think first
Name one task where you would not want to rely on an AI answer, and say why.

---

For example: anything involving secrets or real people's data, or a topic where you could not tell a wrong answer from a right one. If you cannot check it, it is not a safe place to lean on it.
:::

Skip or limit AI when:

- **You could not recognise a wrong answer.** Learn the basics first; then use the tool to go faster.
- **The input is sensitive:** passwords, keys, tokens, real users' personal data, or anything you are not allowed to share. Use small invented examples.
- **You are learning the idea.** If the exercise is to build understanding, having a tool do it removes the point. Ask it for hints or checks, not the finished answer.
- **The rules forbid it** (a course, a client or an employer). Follow them.

## Disclose your use

::: retrieval Think first
A reviewer reads your pull request. What would you want to know about any part of it that an AI tool wrote?

---

Which tool, what it was asked to do, and what you checked. That is exactly what a short disclosure records.
:::

Say what you used AI for and what you checked. This is normal professional practice, not a confession. A short note is enough: *which tool, what for, what you verified.* Your capstone includes an AI-use disclosure with exactly these three fields.

::: margin Honest notes help you
A good disclosure also tells you, later, which parts of your own work you have not fully checked.
:::

## Try it

::: checkpoint Try it
Take one real question you have about PostgreSQL. Write it using the four parts (context, goal, constraints, what correct looks like). If you use an AI tool, build a tiny test with known data first, then check its answer against the PostgreSQL documentation and your test. Write down what you checked.
:::

::: project milestone=verification
Your capstone's verification stage asks how you checked your work. The habits in this lesson are the evidence.
:::
