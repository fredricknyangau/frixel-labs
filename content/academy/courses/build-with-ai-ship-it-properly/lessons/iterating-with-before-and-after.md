---
slug: iterating-with-before-and-after
title: Iterating with before and after
estimated_minutes: 30
outcomes:
  - Change one thing at a time in a prompt and record what happened
  - Compare two prompt versions on the same set of inputs
  - Keep a versioned prompt notebook entry with the version, the change, the inputs, the results and a decision
prerequisites_text:
  - "Lesson: Examples and delimiters"
requires: [examples-and-delimiters]
review_status: draft
competencies:
  - { slug: iterate-with-evidence, outcomes: [0, 1, 2] }
summary: |
  - Change **one thing at a time**, then run the **same inputs** again. Otherwise you cannot tell what helped.
  - Compare versions on a **fixed set of inputs** that includes the hard cases.
  - Keep a **notebook entry per version**: version number, what changed and why, the inputs, the results, and the decision (keep or revert).
  - A change that fixes one case can break another. The notebook shows it.
next_step: |
  Next, module 3 (proposed): **Reliable, structured output**. Until it is written, apply this lesson by building the first version of your capstone prompt specification.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Why change only one thing between prompt versions?
      options:
        - { text: "So that if the result changes, you know which change caused it", correct: true }
        - { text: "Because prompts can only be edited once", why: "You can edit a prompt as often as you like. The point is to learn from each edit." }
        - { text: "To keep the prompt short", why: "Length is not the reason. Clarity about cause is." }
        - { text: "Because the model only reads one change at a time", why: "The model reads the whole prompt each time. The one-change rule is for you." }
      hint: "If you change three things and the result improves, which one helped?"
      explanation: With one change the cause is clear. With several, you cannot tell which helped or which hurt.
      section: one-change-at-a-time
      outcomes: [0]
    - type: single_choice
      prompt: Version 2 of a prompt fixes the case that failed. What should you do before keeping it?
      options:
        - { text: "Run it on the whole fixed set of inputs again and compare with version 1", correct: true }
        - { text: "Run only the case that failed", why: "A fix can break another case. You only find out by running them all." }
        - { text: "Keep it because the failing case now works", why: "One fixed case does not show you have not broken others." }
      hint: "What could a change to the wording do to cases that used to pass?"
      explanation: Comparing on the same fixed set shows whether the change helped overall or only moved the problem.
      section: comparing-versions-on-the-same-inputs
      outcomes: [1]
    - type: multiple_select
      prompt: Which should a prompt notebook entry contain? Select all that apply.
      options:
        - { text: "The version number and the exact prompt text", correct: true }
        - { text: "What you changed and why", correct: true }
        - { text: "The inputs and the results you got", correct: true }
        - { text: "Real members' personal data, to be realistic", why: "Never put real personal data in a prompt notebook. Use invented examples." }
      hint: "Which items let a colleague repeat your test and see the same results?"
      explanation: An entry has the version, the exact prompt, the change and reason, the inputs, the results and the decision. It never includes real personal data.
      section: the-versioned-prompt-notebook
      outcomes: [2]
    - type: true_false
      prompt: If version 3 of a prompt gives worse results than version 2, you should keep version 3 because it is newer.
      answer: false
      feedback_true: "Newer is not better. The notebook lets you revert to the version that performed better."
      hint: "What is the notebook for if you cannot go back?"
      explanation: Keep the version that performs better on your inputs. You can only revert if you saved every version.
      section: the-versioned-prompt-notebook
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        A farm-records prompt returns the weekly milk total. You change three things at once: add an example, shorten the instructions and change the output format. Results get worse and you cannot tell why. What went wrong in your process?
      options:
        - { text: "You changed several things at once, so you cannot tell which change caused the drop", correct: true }
        - { text: "Examples always make results worse", why: "Examples often help. Here you cannot tell which of the three changes hurt." }
        - { text: "The prompt cannot be improved", why: "It can. The process was the problem, not the possibility of improvement." }
        - { text: "You should have used a longer prompt", why: "Length was not the issue. Too many changes at once was." }
      hint: "Could you rerun the test with only one of the three changes?"
      explanation: With three changes at once you cannot isolate the cause. Revert to the last good version, then apply one change at a time and record each result.
      section: worked-example-a-farm-records-summary
      outcomes: [0, 1]
    - type: explain_why
      prompt: In your own words, why should every prompt version be saved, even the ones that did worse?
      hint: "Think about what you can learn from a version that failed, and about going back."
      explanation: A failed version tells you what not to do and lets you return to the last good one. Without it you may repeat the same mistake and cannot show what changed.
      section: the-versioned-prompt-notebook
      outcomes: [2]
---
## One change at a time

::: retrieval Think first
A recipe tastes wrong. You change the salt, the heat and the pan all at once, and now it tastes right. What did you learn about what was wrong?

---

Nothing precise. You cannot know which change mattered. A prompt behaves the same way.
:::

When a prompt does not behave, it is tempting to rewrite it. Instead, form a guess ("it ignores the length limit because the limit comes last"), make **one change** that tests the guess, and run it again. If it helps, you learned something. If it does not, you also learned something, and you revert.

::: definition Regression
A change that fixes one case but breaks another that used to work. The more things you change at once, the harder a regression is to find.
:::

::: margin Same habit as code
This is the same discipline as small commits. A change you can describe in one sentence is a change you can review.
:::

## Comparing versions on the same inputs

::: retrieval Think first
You improved a prompt using three inputs. How could that improvement hide a new problem?

---

The new wording could fail on an input you did not try. Comparing on a fixed, varied set reveals that.
:::

Build a small **fixed set of inputs** and keep it the same across versions: normal cases, hard cases, odd cases. Run each version on the whole set. For each input record whether the output met the requirement (pass or fail) and note any surprise.

| Input | v1 | v2 |
|---|---|---|
| Normal case | Pass | Pass |
| Missing data | Fail | Pass |
| Out of scope | Pass | Fail |

Here v2 fixed one case and broke another. Without the fixed set you would not have noticed. Module 4 turns this into a proper evaluation with expected outputs and pass rates.

## Worked example: a farm records summary

*Illustrative. The inputs are invented. The pass and fail results are an example of how to record them, not a measurement of any model.*

A farmer's cooperative wants a weekly milk total from a list of daily records. Version 1 is `Total the milk for the week.`

| Before | After | Why it's better |
|---|---|---|
| v1: "Total the milk for the week." | v2: adds "Daily records are below, in litres. Reply with the total in litres only, as a number." | One change: the format is stated, so a program can read it |
| v2 run on 1 input | v2 run on the fixed set of 5 | A single input hides regressions |
| Change format, example and length at once | Change only the format, then only add an example | You know which change helped |

Notebook entry:

```text
Prompt: weekly-milk-total
Version: 2
Changed: stated the output format (number of litres only). Why: v1 replied with sentences.
Inputs: 5 invented weeks (normal, one day missing, one record with 'N/A', empty, one with two farms mixed)
Results: pass 4 of 5. Failed: one day missing -> the model guessed a value.
Decision: keep v2; next change: add the rule "If a day is missing reply exactly: MISSING DATA"
```

The next version changes only the missing-day rule. If it fixes that case without breaking the other four, you keep it.

## The versioned prompt notebook

::: retrieval Think first
Six weeks from now a colleague asks why the prompt says "reply exactly: MISSING DATA". Where will the answer be?

---

In the notebook entry for the version that added it, if you wrote down what changed and why. Otherwise nowhere.
:::

Keep every version, like source code. A notebook entry per version:

1. **Version** and the exact prompt text.
2. **Changed**, and **why** (the guess you were testing).
3. **Inputs** used (invented data only) or a link to the fixed set.
4. **Results**: pass or fail per input, and any surprise.
5. **Decision**: keep, revert, or try next.

Use the Academy journal, a text file or a Git repository. What matters is that the entries exist and are never edited after the fact. Module 4 treats prompts as files in version control.

::: project milestone=design
Your capstone's prompt specification is versioned. Every change you make from now on gets an entry like the one above.
:::

## Try it

::: checkpoint Try it
Take your prompt from the last lesson. Write five invented inputs: two normal, one with missing data, one off-topic, one odd. Run version 1 and record pass or fail for each. Make one change, run all five again as version 2, and write a notebook entry with the five elements. Say whether you keep or revert.
:::

## Sources

::: retrieval Think first
Why compare your habit of one change at a time with the guidance in AI providers' own guides?

---

Several guides describe testing prompts with a set of cases and changing them step by step. Seeing that your practice matches published advice is a check on the method, not a replacement for your own tests.
:::

- Your AI provider's prompt engineering guide: sections on testing and iterating on prompts, and on building evaluations.
