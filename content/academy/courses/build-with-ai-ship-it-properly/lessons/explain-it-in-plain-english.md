---
slug: explain-it-in-plain-english
title: Explain it in plain English
estimated_minutes: 30
outcomes:
  - Explain a function's inputs, outputs, side effects and failure cases without reading the AI's own explanation
  - Name what a piece of code does not check, as well as what it does
prerequisites_text: []
requires: [predict-then-run]
review_status: draft
competencies:
  - { slug: explain-code-plainly, outcomes: [0, 1] }
summary: |
  - **Restating the code is not explaining it.** "It calls db.query with three values" says what the code says, not what it does.
  - Five questions: **what goes in, what comes out, what changes, what happens when it fails, and what it depends on.**
  - Also say **what it does not check**. That is usually where the bug or the security hole is.
  - Explain it **before** reading the AI's explanation, or you will just repeat that.
next_step: |
  Next: **How you use AI changes what you learn**. What the research says, and how to choose a mode for each task.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which is an explanation, rather than a restatement, of `recordContribution`?
      options:
        - { text: "\"It saves one contribution for a member, rejecting amounts that are not positive whole shillings, and returns the new row's ID. A duplicate M-Pesa reference makes it throw.\"", correct: true }
        - { text: "\"It checks Number.isInteger, then calls trim and toUpperCase, then calls db.query.\"", why: "This reads the code aloud. It does not say what the function is for, or what happens when it fails." }
        - { text: "\"It is an async function that returns a Promise of a string.\"", why: "True, but it is only the type signature. It explains nothing about behaviour." }
      hint: "Which answer would a treasurer understand?"
      explanation: An explanation says what the code achieves, what it rejects and how it fails, in words that make sense without the code in front of you.
      section: restating-is-not-explaining
      outcomes: [0]
    - type: multiple_select
      prompt: Which of these does `recordContribution` NOT check? Select all that apply.
      options:
        - { text: "Whether the person calling it may record contributions for this member", correct: true }
        - { text: "Whether this M-Pesa reference was already recorded, before the database insert runs", correct: true }
        - { text: "Whether the amount is a positive whole number", why: "It does check this, in the first `if`." }
        - { text: "Whether the reference has spaces at the ends", why: "It removes them with `trim()`. Tidying the value is not the same as checking it, but this one is handled." }
      hint: "Read the function line by line and list what it actually tests."
      explanation: It never checks who is calling, and it relies on the database's UNIQUE constraint to catch duplicate references, which surfaces as an unhandled error. Saying what code does not check is half of explaining it.
      section: say-what-it-does-not-check
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        A member reports that recording a contribution sometimes fails with a raw database error on screen:

        ```text
        error: duplicate key value violates unique constraint "contributions_mpesa_ref_key"
        ```

        Using your explanation of `recordContribution`, what is happening?
      options:
        - { text: "The same M-Pesa reference was submitted twice. The database rejected it, and the function does not handle that error", correct: true }
        - { text: "The database is broken and should drop the constraint", why: "The constraint is doing its job. Removing it would allow double-counted payments." }
        - { text: "The amount was negative", why: "A negative amount is rejected by the function's own check, with a different message." }
        - { text: "trim() removed the reference", why: "trim() only removes spaces at the ends. The error names the unique constraint on the reference." }
      hint: "Which constraint does the error name, and does the function catch errors from the insert?"
      explanation: The UNIQUE constraint caught a duplicate reference, which is correct. The bug is that the function lets the raw error reach the user. It should catch that specific error and return a clear "already recorded" response.
      section: worked-example-an-ai-written-function
      outcomes: [0, 1]
    - type: explain_why
      prompt: In your own words, why explain code before reading the AI's own explanation of it?
      hint: "What would your explanation look like if you had just read the AI's?"
      explanation: If you read the AI's explanation first, you will mostly repeat it, and you cannot tell whether you understood the code or just remembered the text. Explaining first shows what you actually understand. Then the AI's version can check yours.
      section: five-questions
      outcomes: [0]
---
## Restating is not explaining

::: retrieval Think first
A colleague asks what a function does. You answer by reading each line aloud. Have you explained it?

---

No. You have told them what they could already see. An explanation says what the code is for and how it behaves, especially when things go wrong.
:::

In a review, an interview or your capstone defence, "I understand this code" means nothing unless you can show it. The clearest proof is a plain-English explanation.

| Before | After | Why it's better |
|---|---|---|
| "It calls `db.query` with three values." | "It saves one contribution and returns its ID." | Says what it achieves |
| "There's an `if` at the top." | "It rejects amounts that are not positive whole shillings." | Says what the rule protects |
| "Then it returns." | "If the reference was already recorded, the database refuses and the function throws." | Covers the failure |

## Five questions

::: retrieval Think first
List what you would want to know about a function before letting it touch real money.

---

What it receives, what it gives back, what it changes (the database), what happens when something fails, and what it relies on. Those are the five questions below.
:::

Answer these for any function, **before** you read an AI's explanation of it:

1. **What goes in?** The inputs, and what values they can have.
2. **What comes out?** The return value, in normal use.
3. **What changes?** Side effects: database rows, files, messages sent.
4. **What happens when it fails?** Bad input, a missing record, a refused write, a timeout.
5. **What does it depend on?** The database, a table's constraints, another service, an environment variable.

::: margin Say it out loud
Record a two-minute voice note explaining a function, without the code on screen. Gaps you did not notice while reading become obvious when you speak.
:::

## Worked example: an AI-written function

An assistant was asked for a function that records a chama contribution. It wrote:

```ts
type Contribution = { memberId: string; amountKes: number; mpesaRef: string };

export async function recordContribution(db: Db, input: Contribution): Promise<string> {
  if (!Number.isInteger(input.amountKes) || input.amountKes <= 0) {
    throw new Error("amount must be a positive whole number of shillings");
  }
  const ref = input.mpesaRef.trim().toUpperCase();
  const result = await db.query(
    "INSERT INTO contributions (member_id, amount_kes, mpesa_ref) VALUES ($1, $2, $3) RETURNING id",
    [input.memberId, input.amountKes, ref],
  );
  return result.rows[0].id;
}
```

Here is a plain-English explanation using the five questions:

1. **In:** a member ID, an amount in shillings and an M-Pesa reference.
2. **Out:** the ID of the new contribution row.
3. **Changes:** inserts one row into `contributions`. The reference is stored trimmed and in capitals, so `ska1 ` and `SKA1` count as the same.
4. **Fails:** throws if the amount is not a positive whole number. If the database refuses the insert (for example a duplicate reference, caught by a UNIQUE constraint), the error is thrown on to the caller unhandled.
5. **Depends on:** a `contributions` table with those columns, and the database's constraints. It uses `$1, $2, $3` placeholders, so the values are sent separately from the SQL (module 03 explains why that matters).

## Say what it does not check

::: retrieval Think first
Look at the function again. Who is allowed to call it?

---

Anyone who can reach it. Nothing checks that the caller is the treasurer, or that the member belongs to the caller's chama.
:::

The most valuable part of an explanation is often **what the code does not do**:

- It does **not** check who is calling. Any signed-in user could record a contribution for any member. Module 05 calls this an authorization gap.
- It does **not** turn a duplicate reference into a friendly message. The user would see a raw database error.
- It does **not** check that `memberId` exists. It relies on a foreign key in the database to refuse an unknown member.

None of these show up if you only restate the code. All three would come up in a review.

## Try it

::: checkpoint Try it
Take the function you got from an AI tool in the previous lesson, or any short function in a project you can see. Without reading any AI explanation, answer the five questions and list two things it does not check. Record it as a two-minute voice note or write it in your journal. Then ask an AI tool to explain the same function, and note one thing it said that you missed, or one thing it got wrong.
:::

::: project milestone=evaluation
In your defence you will explain an endpoint from your own capstone in exactly this way, including what it does not check and why that is acceptable or fixed.
:::
