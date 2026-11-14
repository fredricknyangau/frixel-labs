---
slug: predict-then-run
title: "Predict, then run"
estimated_minutes: 35
outcomes:
  - Write down what a short function returns for several inputs before running it
  - Investigate a difference between your prediction and the real output, and change the code to fix it
  - Write a similar function yourself without copying the original
prerequisites_text:
  - "Optional: Node.js 22 or later to run the examples. Their real output is shown, so you can follow on a phone"
requires: [verify-before-you-trust]
review_status: draft
competencies:
  - { slug: read-code-before-running, outcomes: [0, 1, 2] }
  - { slug: verify-ai-output, outcomes: [1] }
summary: |
  - **PRIMM**: **P**redict, **R**un, **I**nvestigate, **M**odify, **M**ake. Read code before you trust it.
  - **Write the prediction down** before running. A prediction you only thought about is too easy to adjust afterwards.
  - Pick inputs that could break the code: zero, negative, very large, empty, the wrong type.
  - A gap between prediction and result is the most useful thing that can happen. It shows you exactly what you did not understand.
  - **Make**: write a similar function yourself. That shows the understanding is yours.
next_step: |
  Next: **Explain it in plain English**. Describe what code does well enough that a reviewer would trust you with it.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Why write your prediction down before running the code, rather than just thinking it?
      options:
        - { text: "A written prediction cannot quietly change after you see the result", correct: true }
        - { text: "The code runs faster afterwards", why: "Writing a prediction has no effect on the code. It affects what you learn." }
        - { text: "It is only needed for long functions", why: "Short functions hide surprises too, like the negative-discount case in this lesson." }
      hint: "What tends to happen to an unwritten guess once you see the answer?"
      explanation: Once you see the output it is easy to believe you expected it. A written prediction is an honest record of what you understood.
      section: why-predict-first
      outcomes: [0]
    - type: single_choice
      prompt: "Using the first version of `applyDiscount` in this lesson, what does `applyDiscount(1000, -20)` return?"
      options:
        - { text: "1200", correct: true }
        - { text: "800", why: "That treats -20 as a 20% discount. The code subtracts a negative amount, which adds." }
        - { text: "An error", why: "The first version has no validation, so nothing stops a negative percent." }
        - { text: "1000", why: "The discount is not zero. It is -200, and subtracting -200 adds 200." }
      hint: "Work it out: 1000 × -20 ÷ 100 = ?, then 1000 minus that."
      explanation: 1000 × -20 ÷ 100 = -200, and 1000 − (−200) = 1200. A "discount" that raises the amount is a bug the first version allows.
      section: worked-example-a-discount-function
      outcomes: [0, 1]
    - type: debug_scenario
      prompt: |-
        An AI tool wrote this to total a member's contributions sent from a form:

        ```ts
        const amounts = JSON.parse('["500", "200", "300"]');
        const total = amounts.reduce((sum: number, a: number) => sum + a, 0);
        console.log(total);
        ```

        You predicted `1000`. It prints `0500200300`. What is the cause?
      options:
        - { text: "The amounts are strings, so `+` joins text instead of adding numbers", correct: true }
        - { text: "`reduce` always returns a string", why: "It returns whatever the callback returns. Here that is a string, because of the inputs." }
        - { text: "The starting value 0 is wrong; it should be 1", why: "Starting at 1 would make the total wrong in a different way. The real problem is the type of each value." }
        - { text: "The type annotation `a: number` converts the values", why: "TypeScript annotations are removed before the code runs. They never convert values." }
      hint: "What type are the values inside the JSON, and what does `+` do with a number and a string?"
      explanation: '`JSON.parse` returns strings here, and `0 + "500"` is the string `"0500"`. The `number` annotation is a promise TypeScript cannot check, because `JSON.parse` returns `any`. Validate the input and convert it with `Number(a)`.'
      section: worked-example-a-total-from-a-form
      outcomes: [1]
    - type: single_choice
      prompt: Which "Make" step best shows that you understood the discount function?
      options:
        - { text: "Writing `addLateFine` from scratch, with its own checks and predictions", correct: true }
        - { text: "Asking an AI to write `addLateFine` and running it", why: "That shows the AI can write it, not that you can." }
        - { text: "Copying `applyDiscount` and renaming it", why: "Renaming code you just read checks your typing, not your understanding." }
      hint: "Which option needs you to apply the idea without the original in front of you?"
      explanation: Make means producing something new on your own. If you can write a similar function with the right checks, the understanding is yours.
      section: make-your-own
      outcomes: [2]
    - type: explain_why
      prompt: In your own words, why is a difference between your prediction and the real output useful, rather than a failure?
      hint: "What does the difference point to?"
      explanation: The difference marks exactly what you did not understand, or a bug in the code. Either way you now know where to look. A correct prediction teaches you less.
      section: investigate-the-gap
      outcomes: [1]
---
## Why predict first

::: retrieval Think first
Think of a time you watched someone solve a problem and thought "I knew that". Could you have solved it alone beforehand?

---

Often not. Seeing an answer makes it feel familiar, which is not the same as being able to produce it. Predicting first tests what you really know.
:::

From now on, AI tools will write code for you. The most important skill is **reading code before you trust it**. This lesson uses a method from computing education called **PRIMM**:

1. **Predict**: write down what the code will do for several inputs.
2. **Run**: run it and compare.
3. **Investigate**: explain any difference.
4. **Modify**: change the code to fix or extend it.
5. **Make**: write something similar yourself.

PRIMM was developed and evaluated with school learners before AI coding tools existed. Here it is adapted to AI-written code. That adaptation is the course's choice, not a research finding.

::: margin Choose nasty inputs
Zero, negative numbers, very large numbers, an empty list, text where a number should be. AI-written code is often right for the normal case and wrong at the edges.
:::

## Worked example: a discount function

*Run with Node.js 22, which runs TypeScript files directly.*

An AI assistant was asked for a function that applies a percentage discount to an amount in whole shillings. It wrote:

```ts
function applyDiscount(amountKes: number, percent: number): number {
  return amountKes - Math.round((amountKes * percent) / 100);
}

console.log(applyDiscount(1000, 10));
console.log(applyDiscount(999, 33));
console.log(applyDiscount(1000, 150));
console.log(applyDiscount(1000, -20));
```

**Predict.** Before reading on, write your four predictions in your journal.

**Run.**

```text
900
669
-500
1200
```

Check each line. 1000 less 10% is 900. 999 × 33 ÷ 100 = 329.67, which rounds to 330, and 999 − 330 = 669. A 150% discount makes the amount **negative**, and a −20% "discount" makes it **higher**. The code does exactly what it says, which is not what a shop wants.

## Investigate the gap

::: retrieval Think first
If your prediction for `applyDiscount(1000, 150)` was "an error", what did you assume the code did?

---

That it checked its inputs. It does not. The gap shows an assumption you made, and a missing rule in the code.
:::

Write down why each surprising result happened, in one sentence each. Then decide what the function **should** do. Here: refuse an amount that is not a whole, non-negative number of shillings, and refuse a percentage outside 0 to 100.

**Modify.** Add the checks yourself before you ask any tool:

```ts
function applyDiscount(amountKes: number, percent: number): number {
  if (!Number.isInteger(amountKes) || amountKes < 0) {
    throw new RangeError(`amount must be a whole number of shillings, got ${amountKes}`);
  }
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new RangeError(`percent must be a whole number from 0 to 100, got ${percent}`);
  }
  return amountKes - Math.round((amountKes * percent) / 100);
}

console.log(applyDiscount(1000, 10));
console.log(applyDiscount(999, 33));
try {
  applyDiscount(1000, 150);
} catch (error) {
  console.log((error as Error).message);
}
```

```text
900
669
percent must be a whole number from 0 to 100, got 150
```

## Worked example: a total from a form

*Run with Node.js 22.*

An assistant wrote this to total the amounts a treasurer typed into a form:

```ts
const amounts = JSON.parse('["500", "200", "300"]'); // amounts from a form, as JSON
const total = amounts.reduce((sum: number, a: number) => sum + a, 0);
console.log(total);
```

Predict first. Then the real output:

```text
0500200300
```

The values arrive as **strings**, and `+` with a string joins text. The `a: number` annotation did not help: `JSON.parse` returns `any`, so TypeScript trusts whatever you claim and checks nothing. A version that checks its input and converts it:

```ts
const amounts: unknown = JSON.parse('["500", "200", "300"]');
if (!Array.isArray(amounts) || !amounts.every((a) => typeof a === "string" && /^\d+$/.test(a))) {
  throw new Error("amounts must be a list of whole numbers");
}
const total = amounts.reduce((sum: number, a: string) => sum + Number(a), 0);
console.log(total);
```

```text
1000
```

::: warning Types are not checks
TypeScript types disappear when the code runs. Data from a form, a file, a database or an AI model must be **checked at runtime**. Module 02 shows how to do this with a schema.
:::

## Make your own

::: retrieval Think first
Which of the inputs you tried today would you also try on a function that adds a late fine to a contribution?

---

At least: zero, a negative fine, a fraction of a shilling, and a fine larger than anything sensible. The same edges matter in every money function.
:::

**Make** is the step that shows the understanding is yours. Without copying either version above, write a function `addLateFine(amountKes, fineKes)` that refuses anything that is not a whole, non-negative number of shillings. Then write four predictions for it and run them.

## Try it

::: checkpoint Try it
Ask any AI assistant for a short function (10 to 20 lines) that does something with Kenyan shillings or phone numbers. Before running it, write predictions for four inputs, including at least two edge cases. Run it, write one sentence per gap, then fix one gap yourself. Add an `AI_LOG.md` entry.
:::

::: project milestone=verification
In your capstone defence the reviewer will pick a function from your repository and ask you to predict its output for an input they choose. This is the practice.
:::

## Sources

::: retrieval Think first
Why does the lesson say PRIMM was evaluated with school learners before AI tools?

---

So you know what the evidence covers and what it does not. Applying it to AI-written code is a reasonable choice, but it has not been tested in that setting.
:::

- Sentance, Waite and Kallia, *Teaching computer programming with PRIMM: a sociocultural perspective*, Computer Science Education, 2019.
- Node.js documentation, *Modules: TypeScript* (running TypeScript with type stripping).
