---
slug: break-the-debugging-spiral
title: Break the debugging spiral
estimated_minutes: 30
outcomes:
  - Recognise a debugging spiral, where pasting errors back into an AI keeps producing new fixes that do not work
  - Reproduce a bug, write a hypothesis and a check for it, and only then ask an AI a targeted question
prerequisites_text:
  - "Optional: Node.js 22 or later to run the example. Its real output is shown"
requires: [how-you-use-ai-changes-what-you-learn]
review_status: draft
competencies:
  - { slug: debug-with-a-hypothesis, outcomes: [0, 1] }
  - { slug: ask-precise-questions, outcomes: [1] }
summary: |
  - A **debugging spiral** is pasting the error into an AI, applying its fix, getting a new error, and repeating. The code changes, but your understanding does not.
  - In the 2026 skill-formation study, relying on AI to debug was one of the **lowest-scoring** patterns.
  - Break it with four steps: **reproduce** it, **hypothesise** a cause, **check** the hypothesis yourself, then **ask** a narrow question if you are still stuck.
  - Cap solo debugging at **25 minutes**, then write a short bug report and ask a person or the AI with it.
next_step: |
  That completes module 01. Next, module 02: **The parts of a specification**. Say what you want precisely enough to check it.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which is a hypothesis you can check, rather than a guess?
      options:
        - { text: "\"The function reads `c.amount`, but the rows have `amount_kes`. If so, logging the row's keys will not show `amount`.\"", correct: true }
        - { text: "\"Something is wrong with the reduce.\"", why: "This names an area, not a cause, and gives you nothing to test." }
        - { text: "\"JavaScript is broken.\"", why: "This cannot be tested, and it is almost never true." }
      hint: "Which statement says what you would see if it were true?"
      explanation: A hypothesis names a specific cause and a check whose result would confirm or rule it out.
      section: four-steps-out
      outcomes: [1]
    - type: true_false
      prompt: If an AI's fix makes the error message go away, the bug is fixed.
      answer: false
      feedback_true: "A fix can hide a symptom (for example by catching the error, or defaulting a value to 0) while the real cause stays. You need a test that shows the correct result."
      hint: "What would a fix that sets every missing value to 0 do to a contribution total?"
      explanation: No error is not the same as correct. Prove the fix with a test that failed before and passes after, using a result you worked out yourself.
      section: what-a-spiral-looks-like
      outcomes: [0]
    - type: debug_scenario
      prompt: |-
        This runs without an error but prints `NaN`:

        ```ts
        const rows = [
          { id: 1, amount_kes: 500, mpesa_ref: "SKA1B2C3D4" },
          { id: 2, amount_kes: 700, mpesa_ref: "SKA5E6F7G8" },
        ];
        function memberTotal(contributions: any[]): number {
          return contributions.reduce((sum, c) => sum + c.amount, 0);
        }
        console.log(memberTotal(rows));
        ```

        What is the cause?
      options:
        - { text: "The rows have `amount_kes`, not `amount`, so `c.amount` is undefined and `0 + undefined` is NaN", correct: true }
        - { text: "`reduce` cannot add numbers", why: "`reduce` adds numbers fine. The values it receives are not numbers." }
        - { text: "The starting value must be `0.0`", why: "`0` and `0.0` are the same number in JavaScript." }
        - { text: "The M-Pesa references are not valid", why: "The references are never used in the total." }
      hint: "Log `Object.keys(rows[0])`. Is there a key called `amount`?"
      explanation: The AI guessed the field name. `c.amount` is `undefined`, and adding `undefined` to a number gives `NaN`. Using `any` stopped TypeScript from catching it. Use the real column name and a proper type.
      section: worked-example-a-total-that-prints-nan
      outcomes: [1]
    - type: explain_why
      prompt: In your own words, why does a debugging spiral leave you less able to fix the next bug?
      hint: "What did you learn about the cause during the spiral?"
      explanation: In a spiral the AI does the reasoning and you only move text between windows. You never form or test a hypothesis, so you do not learn how the system works or how to find causes. The next bug is just as hard.
      section: what-a-spiral-looks-like
      outcomes: [0]
---
## What a spiral looks like

::: retrieval Think first
You paste an error into an AI tool. It suggests a fix. You apply it and get a different error. You paste that in. Describe what happens next, and what you have learned by the fifth round.

---

Usually more of the same: new fixes, new errors, sometimes a "fix" that hides the error without solving anything. After five rounds the code has changed a lot, and you understand it less than at the start.
:::

A **debugging spiral** is a loop: error → paste into AI → apply fix → new error → paste again. Each round feels like progress because something changes. But nobody is building a model of what is actually wrong, least of all you.

Spirals are dangerous for two reasons:

- **Fixes can hide symptoms.** A suggested `?? 0` or an empty `catch` makes the error disappear and the answer wrong.
- **You stop learning to debug.** In the 2026 skill-formation study, the largest gap between the AI group and the hand-coding group was in debugging, and relying on AI to debug was one of the lowest-scoring patterns.

::: margin The 25-minute rule
If you have been stuck for 25 minutes, stop. Write a short bug report (below) and ask a person, or the AI, with that report instead of the raw error.
:::

## Four steps out

::: retrieval Think first
A doctor does not prescribe medicine for every symptom a patient lists. What do they do first?

---

They form a hypothesis about the cause and check it, with an examination or a test. Debugging works the same way.
:::

1. **Reproduce.** Find the smallest input that shows the bug, and write down the result you expected. If you cannot reproduce it, you cannot know when it is fixed.
2. **Hypothesise.** Write one sentence: "I think X causes it. If so, I will see Y when I check Z."
3. **Check, yourself.** Log a value, read the data, run one query. Confirm or rule out the hypothesis. If you rule it out, write the next one.
4. **Ask narrowly.** If you are still stuck, ask an AI or a person a **specific** question, with your hypothesis and what you checked.

**A bug report card** (use it for step 4):

```text
What I expected:   memberTotal(rows) returns 1200
What happened:     it returns NaN, with no error
Smallest repro:    the two rows and the function, 9 lines
I think:           c.amount is not a number
I checked:         console.log(rows[0].amount) prints undefined
Question:          what is the right way to type rows from the database so this is caught?
```

Compare that with pasting `NaN` and asking "fix this". The card gets a precise answer, and you already know most of it.

## Worked example: a total that prints NaN

*Run with Node.js 22.*

An AI tool wrote a function to total a member's contributions, using the rows the database returns:

```ts
// Rows as the database driver returns them for one member
const rows = [
  { id: 1, amount_kes: 500, mpesa_ref: "SKA1B2C3D4" },
  { id: 2, amount_kes: 700, mpesa_ref: "SKA5E6F7G8" },
];

function memberTotal(contributions: any[]): number {
  return contributions.reduce((sum, c) => sum + c.amount, 0);
}

console.log(memberTotal(rows));
```

```text
NaN
```

**Reproduce:** expected `1200`, got `NaN`, no error. **Hypothesise:** "`c.amount` is not a number. If so, logging the keys of a row will not show `amount`." **Check:**

```ts
console.log(Object.keys(rows[0]));
console.log(rows[0].amount);
```

```text
[ 'id', 'amount_kes', 'mpesa_ref' ]
undefined
```

Confirmed. The AI guessed a field name that does not exist, and `any` switched off TypeScript's checks, so nothing complained. `0 + undefined` is `NaN`. The fix is to use `amount_kes` and give the rows a real type, so a wrong field name becomes a compile error instead of a wrong answer.

::: warning A fix that hides the bug
An assistant might suggest `sum + (c.amount ?? 0)`. That prints `0`, with no error and no `NaN`, and every member's total is wrong. Always check a fix against the result you expected.
:::

## Try it

::: checkpoint Try it
Next time you are stuck on a bug in any exercise, do not paste the error into an AI first. Fill in the bug report card: expected, happened, smallest repro, hypothesis, what you checked. Only then ask, and paste the card instead of the error. Record in your AI-use log whether the answer was better than usual.
:::

::: project milestone=verification
Your capstone defence includes a live debugging task. Reviewers look for a hypothesis and a check, not for a quick paste into a chat window.
:::
