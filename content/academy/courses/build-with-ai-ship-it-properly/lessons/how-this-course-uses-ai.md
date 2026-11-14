---
slug: how-this-course-uses-ai
title: How this course uses AI
estimated_minutes: 25
outcomes:
  - Explain the difference between hint mode and build mode, and which one applies to a task
  - Write an AI-use log entry that says what the tool drafted, what you changed or rejected, and how you checked it
prerequisites_text: []
requires: [change-it-push-it-see-it]
review_status: draft
competencies:
  - { slug: choose-ai-mode, outcomes: [0] }
  - { slug: log-ai-use, outcomes: [1] }
summary: |
  - AI is allowed throughout the course. What changes is **how** you use it.
  - **Hint mode** (lessons and exercises): the AI may explain, question you and give hints. It does not write the answer for you.
  - **Build mode** (from module 04): the AI may draft code. You review every line with the checklist before you accept it.
  - **Think first**: write your own prediction or attempt before you ask.
  - Keep an **AI-use log** (`AI_LOG.md`): tool, what it drafted, what you changed, what you rejected, how you verified. Never put secrets or real personal data in a prompt.
next_step: |
  Next, module 01: **What a model reads and writes**. What actually happens when you send a prompt.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: You are doing a module 01 exercise that asks you to predict a function's output. Which use of AI fits hint mode?
      options:
        - { text: "Write your prediction first, then ask the AI what a line you were unsure about does", correct: true }
        - { text: "Paste the function in and copy the AI's predicted output", why: "That gives you the AI's answer, not yours. The exercise exists to build your own reading skill." }
        - { text: "Ask the AI to rewrite the function so it is easier to predict", why: "That changes the exercise instead of doing it." }
      hint: "In hint mode, who produces the answer?"
      explanation: In hint mode you produce the answer and the AI helps you understand. Prediction first, question second.
      section: two-modes
      outcomes: [0]
    - type: true_false
      prompt: In build mode, code the AI drafted can be committed as soon as the tests pass.
      answer: false
      feedback_true: "Build mode still needs your review. Tests only check what you thought to test. You review the diff with the checklist and must be able to explain it."
      hint: "What does build mode require before you accept a change?"
      explanation: Build mode means the AI may draft. You still review every line, run the checklist, and log what you changed or rejected.
      section: two-modes
      outcomes: [0]
    - type: debug_scenario
      prompt: |-
        A learner's AI-use log entry reads:

        ```text
        2026-11-20  Used AI for the page.
        ```

        A reviewer says it is not useful. What is missing?
      options:
        - { text: "What the tool drafted, what the learner changed or rejected, and how they checked it", correct: true }
        - { text: "The full chat transcript", why: "A transcript is long and hard to review. A short entry with the key fields is better." }
        - { text: "The learner's password for the AI tool", why: "Never record passwords anywhere. They are not part of a log." }
        - { text: "Nothing. Saying AI was used is enough", why: "It does not tell a reviewer which parts to look at closely, or what was verified." }
      hint: "Compare the entry with the fields in the template."
      explanation: A useful entry names what was drafted, what you changed, what you rejected and how you verified it. That tells a reviewer, and you, which parts have been checked.
      section: the-ai-use-log
      outcomes: [1]
    - type: multiple_select
      prompt: Which must never go into a prompt? Select all that apply.
      options:
        - { text: "An API key or database password", correct: true }
        - { text: "A real chama member's phone number", correct: true }
        - { text: "An invented example that shows your problem", why: "Small invented examples are exactly what you should share." }
        - { text: "An error message with secrets and personal data removed", why: "Once the sensitive parts are removed, sharing it is the right habit." }
      hint: "Which items would harm someone if they left your machine?"
      explanation: Secrets and real personal data never go into a prompt. Use invented examples, and remove sensitive values before sharing an error.
      section: what-never-goes-into-a-prompt
      outcomes: [1]
    - type: explain_why
      prompt: In your own words, why does the course ask you to write your own attempt before you ask an AI tool?
      hint: "Think about the research mentioned in this lesson."
      explanation: Studies found that when students simply took AI answers, they did better in practice but worse later without the tool. When the AI was set up to give hints instead, most of that harm went away. Writing your attempt first keeps the thinking, and the learning, with you.
      section: think-first-then-ask
      outcomes: [0]
---
## Two modes

::: retrieval Think first
A friend does your maths homework for you every week. You get full marks. What happens in the exam?

---

You have practised copying, not solving. AI can do the same to you if you let it write the answers while you are still learning.
:::

AI is allowed throughout this course. Banning it would be pointless, because you will use it at work. What changes is **how** you use it, depending on whether you are learning or delivering.

| | Hint mode | Build mode |
|---|---|---|
| Where | Lessons and exercises, modules 00 to 03 | Building features, modules 04 to 06 |
| AI may | Explain, ask you questions, give hints, check your answer | Draft code, tests and documentation |
| AI may not | Write the answer you are meant to produce | Get its code into your repository without your review |
| You always | Attempt first | Review every line with the checklist, and be able to explain it |

Some assessments are done with AI off, to measure what **you** can do. They are labelled clearly.

## Think first, then ask

::: retrieval Think first
Why would asking for a hint be better for learning than asking for the answer, if both are quick?

---

A hint leaves the thinking to you. The effort of working it out is what makes it stick.
:::

Before you ask an AI anything in hint mode, write your own attempt: a prediction, a first draft, or the question you are stuck on. Then ask about the gap.

The evidence for this is in module 01. In one large study, students who used an unrestricted chatbot did better during practice but **worse** in a later exam without it. A version set up to give hints instead of answers largely removed that harm. You can set up any assistant the same way: tell it you are learning, and ask for hints and questions rather than solutions.

::: margin A prompt that keeps you learning
"I'm learning this. Don't give me the answer. Ask me one question that would help me find the bug myself."
:::

## The AI-use log

::: retrieval Think first
A reviewer is looking at your project. Which parts would they want to look at most closely?

---

The parts an AI drafted that you did not fully check. A log tells them, and you, where those are.
:::

From today, keep a file called `AI_LOG.md` in each repository. Add an entry whenever an AI tool helps with the work:

```text
2026-11-20  Page heading layout
Tool:       an AI coding assistant (chat)
Drafted:    CSS for the heading on narrow screens
I changed:  font size, because its value overflowed on my phone
I rejected: its suggestion to add a CSS framework (not needed for one page)
Verified:   opened on two phones, and read every CSS line it wrote
Data:       no secrets or personal data in the prompt
```

Writing down what you **rejected** matters. It shows judgement, and you will be asked about it in your defence.

## What never goes into a prompt

::: retrieval Think first
You paste an error message into an AI chat. Name one thing that might be hiding in it.

---

A connection string with a password, an API key, or a real person's name or phone number. Error messages often contain more than you think.
:::

Never put these in a prompt: passwords, API keys, tokens and connection strings, or real people's personal data (names, phone numbers, M-Pesa messages, health details). Use small invented examples instead, and remove sensitive values from errors before you share them.

## Try it

::: checkpoint Try it
Create `AI_LOG.md` in your `my-first-page` repository. If you used an AI tool at any point in module 00, write an entry for it. If you did not, write one entry that says so: "none" is a valid answer and still a habit.
:::

::: project milestone=verification
Your capstone's AI-use disclosure is built from this log. A good log makes the disclosure easy and honest.
:::
