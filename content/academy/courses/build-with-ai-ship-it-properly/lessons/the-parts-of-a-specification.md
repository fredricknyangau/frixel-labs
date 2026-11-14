---
slug: the-parts-of-a-specification
title: The parts of a specification
estimated_minutes: 30
outcomes:
  - "Name the parts of a prompt specification: context, task, inputs, constraints, output format and examples"
  - Write a prompt that states context, task, inputs, constraints and output format
  - Check a prompt against a short checklist before you run it
prerequisites_text:
  - "Module 01: Work with AI as an engineer"
requires: [why-models-invent-facts]
review_status: draft
competencies:
  - { slug: write-prompt-spec, outcomes: [0, 1, 2] }
summary: |
  - Treat a prompt as a **specification**: another engineer should be able to run it and get the same behaviour.
  - Parts: **context**, **task**, **inputs**, **constraints**, **output format**, and **examples** (next lesson).
  - Say what to do **and** what to do when the input does not fit (an out-of-scope or missing-information reply).
  - Before running, **check the prompt against the checklist**. Most failures are a missing part.
next_step: |
  Next: **Instructions a model can't misread**. Turn a vague instruction into a contract you can check.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: What makes a prompt a "specification"?
      options:
        - { text: "Another engineer can run it and expect the same behaviour, because the task, inputs, constraints and output format are stated", correct: true }
        - { text: "It is very long", why: "Length is not the point. A short prompt can be a good specification, and a long one can leave things out." }
        - { text: "It uses polite language", why: "Politeness does not define behaviour." }
        - { text: "It starts with 'You are an expert'", why: "A role line may help set a tone but does not specify behaviour on its own." }
      hint: "Think about handing the prompt to a colleague. What must they not have to guess?"
      explanation: A specification removes guesswork. The behaviour should follow from what is written, not from the reader's assumptions.
      section: a-prompt-is-a-specification
      outcomes: [0]
    - type: multiple_select
      prompt: Which of these are parts of a prompt specification? Select all that apply.
      options:
        - { text: "Context", correct: true }
        - { text: "Constraints", correct: true }
        - { text: "Output format", correct: true }
        - { text: "A guarantee of the answer's correctness", why: "A prompt cannot guarantee correctness. You test for it." }
      hint: "Which items describe what you give or require, not what you hope for?"
      explanation: Context, task, inputs, constraints, output format and examples are the parts you control. Correctness is something you measure afterwards.
      section: the-six-parts
      outcomes: [0, 1]
    - type: single_choice
      prompt: A prompt says "Summarise this." Which part is most obviously missing for a program to use the result?
      options:
        - { text: "The output format", correct: true }
        - { text: "A greeting", why: "A greeting does not affect whether a program can read the result." }
        - { text: "A longer role description", why: "A role does not tell the program what shape to expect." }
      hint: "What would your code need to know about the reply to read it?"
      explanation: Without a stated format, the reply can be a paragraph, a list or a table, and a program cannot rely on any of them.
      section: the-six-parts
      outcomes: [1]
    - type: true_false
      prompt: A prompt only needs to say what to do when the input is normal.
      answer: false
      feedback_true: "Real inputs are often odd: missing, off-topic or in another language. Say what the output must be then."
      hint: "What should happen when a member asks about something outside the SACCO's services?"
      explanation: A specification covers the missing and out-of-scope cases too. Otherwise the model improvises, and the behaviour varies.
      section: a-checklist-before-you-run-it
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        This prompt is run by an app that sends school fee reminders:

        ```text
        Write a reminder about school fees.
        ```

        The app expects a short SMS under 160 characters in English that includes the amount and the due date. Every run gives a long letter with no amount. Why does this prompt fail?
      options:
        - { text: "It gives no inputs, constraints or output format, so the model chooses all of them itself", correct: true }
        - { text: "The model does not understand school fees", why: "It understands the topic. It lacks the amount, the date and the format you want." }
        - { text: "The prompt is too short to be sent", why: "Short prompts can work. This one is missing required parts." }
        - { text: "SMS messages cannot be written by a model", why: "The model can write short text. The prompt never asked for it." }
      hint: "Where in the prompt are the amount, the due date and the length limit?"
      explanation: Nothing in the prompt supplies the amount or date, or limits the length and language. Add the inputs, the constraints and the output format.
      section: worked-example-a-school-fee-reminder
      outcomes: [1, 2]
    - type: explain_why
      prompt: In your own words, why should a prompt say what to reply when the input is out of scope?
      hint: "What does a model do when no rule covers the situation?"
      explanation: When nothing is specified the model improvises, and the result varies between runs and may be wrong. A defined reply for the out-of-scope case is predictable and can be tested.
      section: a-checklist-before-you-run-it
      outcomes: [2]
---
## A prompt is a specification

::: retrieval Think first
You hand a colleague a one-line task: "Write the reminder." What questions would they ask you before they could do it?

---

Who is it for? What amount and date? How long? In which language? Every question is a missing part of the specification. A model does not ask. It guesses.
:::

When you chat casually with an assistant, a rough message is fine because you can correct it. When a prompt runs inside a product, nobody is there to correct it, so it must work as a **specification**: written so that another engineer can run it and get the same behaviour.

::: definition Prompt specification
A prompt written so that the task, the inputs, the rules and the shape of the output are all stated, and the behaviour can be tested against it.
:::

::: margin Write for a stranger
Imagine the reader knows nothing about your project. If they could not do the task from the prompt alone, a model cannot either.
:::

## The six parts

::: retrieval Think first
Without looking below, name the pieces of information a good instruction to a colleague usually contains.

---

Why it matters (context), what to do (task), what they work from (inputs), the rules (constraints), how to hand it back (format), and sometimes a sample of good work (examples).
:::

1. **Context**: who the assistant serves and why, in a sentence or two. For example, "You help members of a savings cooperative (SACCO) with questions about its services."
2. **Task**: the one thing to do, in a clear verb phrase. "Write one SMS reminder."
3. **Inputs**: the data to work from, supplied and labelled. "Member name: ..., Amount: ..., Due date: ..."
4. **Constraints**: the rules, including what not to do. "English only. Under 160 characters. Do not mention other members. Use only the inputs above."
5. **Output format**: the exact shape of the reply. "Reply with the SMS text only, no quotation marks."
6. **Examples**: one or two samples of an input and the exact output wanted. The next lesson covers them.

Also define the **gap cases**: what to reply when an input is missing, or the request is outside the task. For example: "If the amount or due date is missing, reply exactly: MISSING DATA".

## Worked example: a school fee reminder

*Illustrative. The prompts are real text you can use. The reply shown is written by hand.*

An app sends a reminder to a parent. The first attempt: `Write a reminder about school fees.`

| Before | After | Why it's better |
|---|---|---|
| "Write a reminder about school fees." | Adds context: "You write SMS reminders for a primary school bursar." | The model knows the situation and tone |
| No data | Inputs: parent name, amount, due date, labelled | The reply uses real values, not invented ones |
| No limits | "English. Under 160 characters. Polite. Do not mention other families." | Length, language and privacy are fixed |
| No format | "Reply with the SMS text only." | The program can send the reply as it is |
| No gap rule | "If any input is missing, reply exactly: MISSING DATA" | A missing value is detected, not guessed |

```text
You write SMS reminders for a primary school bursar.

Write one reminder using only the inputs below.
Rules: English only. Under 160 characters. Polite. Do not mention other families.
If any input is missing, reply exactly: MISSING DATA
Reply with the SMS text only.

INPUTS
Parent name: Wanjiru
Amount due: 12,500 shillings
Due date: 15 March
```

Example of a good reply: `Dear Wanjiru, a kind reminder that school fees of 12,500 shillings are due on 15 March. Thank you.` Count the characters yourself and check it is under 160. If it is longer, the constraint is not holding and the prompt needs another iteration.

## A checklist before you run it

::: retrieval Think first
You are about to run a prompt that sends messages to real parents. What would you check first?

---

That every part is present, that nothing private is included, and that there is a defined result for odd input. A short checklist makes that routine.
:::

Before running a prompt, check:

1. **Context**: does it say who the assistant serves and why?
2. **Task**: is there one clear verb and one outcome?
3. **Inputs**: is all the data the answer needs in the prompt, and labelled?
4. **Constraints**: language, length, tone, what is forbidden?
5. **Format**: could a program read the reply without guessing?
6. **Gap cases**: what is the reply when data is missing or the request is out of scope?
7. **Privacy**: does the prompt contain only the personal data the task needs?

Then run it on at least one odd input as well as a normal one. A prompt that only works on the easy case is not yet a specification.

::: project milestone=design
Pick one feature of your capstone (for example, recording a chama contribution) and write each of the parts above for the prompt you would give your coding assistant. This is version 1.
:::

## Try it

::: checkpoint Try it
Take a task from your own life or work, such as replying to a customer in English or Swahili. Write the prompt with all seven checklist items. Run it on one normal input and one odd input (missing data or an off-topic request). Save the prompt, the two inputs and the replies in your notebook as version 1. Use invented data only.
:::

## Sources

::: retrieval Think first
Why compare your checklist with what AI providers recommend in their own guides?

---

The providers' guides describe what works for their models and are updated. They are the checkable reference, not a memory of last year's advice.
:::

- Your AI provider's prompt engineering guide: sections on being clear and specific, giving context, and specifying output format.
- At least two providers' guides, so you can see which advice is common and which is specific to one model.
