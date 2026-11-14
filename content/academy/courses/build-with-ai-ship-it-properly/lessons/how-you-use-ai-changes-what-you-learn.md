---
slug: how-you-use-ai-changes-what-you-learn
title: How you use AI changes what you learn
estimated_minutes: 25
outcomes:
  - Describe what controlled studies found about learning and working with AI assistance, including their limits
  - Choose how to use AI for a task (no AI, ask for explanations, or let it draft and review) depending on whether you are learning or delivering
prerequisites_text: []
requires: [explain-it-in-plain-english]
review_status: draft
competencies:
  - { slug: explain-model-limits, outcomes: [0] }
  - { slug: choose-ai-mode, outcomes: [0, 1] }
summary: |
  - In a 2026 controlled trial, developers learning an unfamiliar library **with** AI scored about **50%** on a follow-up quiz, against **67%** for those who coded by hand. The biggest gap was in **debugging**.
  - In the same study, people who used AI to **ask for explanations** learned more than people who **handed it the work**.
  - In a 2025 field experiment, students with an unrestricted chatbot did better in practice but **17% worse** in a later exam without it. A version that gave hints largely removed the harm.
  - Experienced developers in a 2025 trial were **19% slower** with AI on their own large projects, while believing they were faster. **Measure; do not trust the feeling.**
  - Choose a mode per task: **no AI**, **ask for explanations**, or **AI drafts, you review**.
next_step: |
  Next: **Break the debugging spiral**. What to do when the AI's fix does not work, and its next fix does not either.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: In the 2026 trial, which group of AI users learned the most?
      options:
        - { text: "Those who used AI to ask for explanations and conceptual answers, not only for code", correct: true }
        - { text: "Those who let AI write all the code", why: "They finished quickly but scored among the lowest on the quiz." }
        - { text: "Those who pasted every error back into the AI", why: "Relying on AI to debug was one of the low-scoring patterns." }
      hint: "Which use keeps the thinking with the learner?"
      explanation: The stronger scorers used AI to build understanding, by asking follow-up questions, requesting explanations and asking conceptual questions. Delegating the work was linked to the lowest scores.
      section: what-the-studies-found
      outcomes: [0]
    - type: single_choice
      prompt: You need to learn how database transactions work for module 03, and you have a deadline for a small feature that uses them. Which plan fits the evidence?
      options:
        - { text: "Learn the concept first, with no AI or with AI only answering your questions, then let AI help draft the feature, which you review", correct: true }
        - { text: "Let AI write the feature now and learn transactions later", why: "That skips the learning and leaves you unable to review the code it wrote." }
        - { text: "Never use AI for anything involving databases", why: "That ignores where AI helps. The point is to choose the mode for the task." }
      hint: "Which part of the task is learning, and which is delivering?"
      explanation: Learn the new concept in a mode that keeps the thinking with you, then use AI to go faster on the delivery, which you can now review.
      section: choose-a-mode-for-each-task
      outcomes: [1]
    - type: true_false
      prompt: If a tool makes you feel faster, you can be confident it is making you faster.
      answer: false
      feedback_true: "In the 2025 trial, experienced developers believed AI made them about 20% faster when it actually made them about 19% slower on those tasks. Feelings are not measurements."
      hint: "What did developers in the 2025 trial believe, compared with what was measured?"
      explanation: Feeling faster and being faster are different. If speed matters, time yourself on comparable tasks with and without the tool.
      section: what-the-studies-found
      outcomes: [0]
    - type: debug_scenario
      prompt: |-
        A learner's journal after two weeks:

        ```text
        Week 1: finished all exercises fast with AI writing the code.
        Week 2: AI-off check. Could not predict 2 of 3 snippets.
                Could not explain my own exercise 4.
        ```

        What most likely went wrong?
      options:
        - { text: "They delegated the work during learning, so the understanding never formed", correct: true }
        - { text: "The AI-off check was unfair because AI is allowed in the course", why: "AI is allowed, but some checks measure what you can do yourself. That is the point of an AI-off check." }
        - { text: "Week 2's snippets were harder, so the result means nothing", why: "Failing to explain their own exercise 4 shows the gap was in their understanding, not in the difficulty." }
        - { text: "They should have used a more powerful AI tool", why: "A better tool would have made delegating even easier. It would not have built understanding." }
      hint: "Compare this with the low-scoring patterns in the 2026 study."
      explanation: This matches the delegation pattern. Finishing fast while learning little. The fix is hint mode during learning, with predictions and explanations first.
      section: what-the-studies-found
      outcomes: [0, 1]
    - type: explain_why
      prompt: In your own words, why should you be careful about applying these studies to yourself?
      hint: "Look at who took part, which tools they used, and how long the studies lasted."
      explanation: The participants, tasks and tools differ from this course. Most studies were short, done outside Africa and with older tools. They show a direction (how you use AI matters), not a precise prediction for you. That is also why this pilot measures its own learners.
      section: what-these-studies-do-not-show
      outcomes: [0]
---
## What the studies found

::: retrieval Think first
Guess: if two groups learn a new programming library, one with an AI assistant and one without, which group understands it better a few minutes later?

---

In the study below, the group without AI. But the more useful finding is about how the AI group used it.
:::

Three studies are worth knowing because they were **controlled**: people were randomly assigned to use AI or not, so the difference can be attributed to the AI.

**Learning a new library (Anthropic, January 2026).** 52 mostly junior developers, all regular Python users, learned Trio, a library none of them knew. Half could use an AI assistant. Afterwards everyone took a quiz without AI. The AI group averaged about **50%**, against **67%** for those who coded by hand. The AI group was not significantly faster, and the biggest gap was in **debugging**. How people used the AI mattered: those who asked follow-up questions and requested explanations scored well, while those who delegated the code or relied on AI to debug scored lowest.

**Maths in a high school (Bastani and others, PNAS, 2025).** Nearly a thousand students in Turkey practised with either a standard GPT-4 chat, a version set up as a tutor that gave hints, or no AI. With AI, practice scores went up. But in the exam afterwards, without AI, the standard-chat group did **17% worse** than students who never had it. The hint-giving tutor **largely removed** that harm.

**Experienced developers on their own projects (METR, July 2025).** 16 experienced open-source developers did 246 real tasks on large projects they knew well, with AI allowed or not. With AI they took **19% longer**. Before starting they had predicted it would make them faster, and afterwards they still believed it had sped them up by about 20%.

::: margin Speed is real too
An earlier industry-run experiment found developers finished one small, well-defined task about 56% faster with an AI assistant. AI can speed up well-specified work. That is one reason module 02 teaches you to specify first.
:::

## What these studies do not show

::: retrieval Think first
Name two ways the people in these studies might differ from you.

---

For example: their country and first language, how experienced they were, which AI tools they used, and how long the study lasted (minutes or weeks, not months).
:::

Read these results as a **direction**, not a prediction:

- They were **short**. Nobody measured what people could do six months later.
- They were done **outside Africa**, mostly in English, with tools from 2023 to 2025. Newer tools, and agents that do more on their own, may change the picture.
- The maths study was not about code, so it applies to programming only indirectly.
- None of them tested this course.

That is why the pilot measures its own learners: an AI-off check at each milestone, compared with what you can do with AI.

## Choose a mode for each task

::: retrieval Think first
Which part of building a feature do you most need to understand yourself, even if AI writes the code?

---

Enough to review it: what it should do, how it can fail, and how you would know. If you cannot judge the code, you cannot take responsibility for it.
:::

| Mode | When | Example |
|---|---|---|
| **No AI** | You are learning a concept for the first time, or an AI-off check | Predicting the output of a snippet in module 01 |
| **Ask for explanations** | You are learning, but stuck or unsure | "Explain what `RETURNING id` does in this query, and ask me one question to check I understood" |
| **AI drafts, you review** | You understand the concept and need to deliver | Generating the endpoint after you wrote the tests (module 04) |

Most tasks have a learning part and a delivering part. Use a different mode for each.

## Try it

::: checkpoint Try it
Look back at your AI-use log for module 00 and module 01. For each entry, write which mode you used and whether it was the right one. Then choose a mode for the next three tasks you expect to do, and write why.
:::

## Sources

::: retrieval Think first
Why does each finding in this lesson carry a year?

---

Because AI tools change quickly, and a result from 2025 may not hold for the tools you use in 2027. The year tells you how old the evidence is.
:::

- Shen and Tamkin, *How AI Impacts Skill Formation*, Anthropic, January 2026 (arXiv:2601.20245), and Anthropic's research summary *How AI assistance impacts the formation of coding skills*.
- Bastani and others, *Generative AI without guardrails can harm learning: Evidence from high school mathematics*, PNAS 122(26), 2025.
- Becker and others (METR), *Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity*, July 2025 (arXiv:2507.09089).
- Peng and others, *The Impact of AI on Developer Productivity: Evidence from GitHub Copilot*, 2023 (arXiv:2302.06590).
