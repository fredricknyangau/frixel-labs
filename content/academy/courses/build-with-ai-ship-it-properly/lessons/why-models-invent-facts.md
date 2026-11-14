---
slug: why-models-invent-facts
title: Why models invent facts
estimated_minutes: 30
outcomes:
  - Explain why a model can state a false thing fluently and with confidence
  - List the kinds of information a model cannot know unless it is given them or a tool
  - Write a prompt that allows "the source does not say" as an answer, and test that it works
prerequisites_text:
  - "Lesson: Why outputs vary"
requires: [why-outputs-vary]
review_status: draft
competencies:
  - { slug: explain-model-limits, outcomes: [0] }
  - { slug: recognise-fabrication, outcomes: [1, 2] }
summary: |
  - A model produces text that **fits the pattern** of a good answer. It does not look facts up unless it is given a tool.
  - So it can state false things in a confident, well-formed way. Confidence is not evidence.
  - A model cannot know **your private data**, **recent events** or **what happened after its training** unless you supply them.
  - Give it the source in the prompt, and **allow it to say "the source does not say"**. Then test with a question the source cannot answer.
next_step: |
  Next: **Verify before you trust**. A habit for every AI answer, starting with a query that runs and is still wrong.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Why can a model give a confident answer that is false?
      options:
        - { text: "It generates text that fits the pattern of a good answer, and a pattern can be followed without the facts being true", correct: true }
        - { text: "It lies on purpose", why: "A model has no intention to deceive. The problem is how the text is produced." }
        - { text: "It looked the fact up and the website was wrong", why: "A plain model does not browse. It writes from patterns unless given a tool." }
        - { text: "Confident answers are always true", why: "Confidence in the wording says nothing about correctness." }
      hint: "Is a well-formed sentence the same thing as a checked fact?"
      explanation: The model produces likely text. A fluent, specific-sounding answer can be produced with no check that it is true.
      section: fluent-is-not-the-same-as-true
      outcomes: [0]
    - type: multiple_select
      prompt: Which of these can a model NOT know unless you give it to the model or connect a tool? Select all that apply.
      options:
        - { text: "A particular SACCO's loan interest policy", correct: true }
        - { text: "This morning's weather in Nairobi", correct: true }
        - { text: "What one member's balance is today", correct: true }
        - { text: "What the word 'contribution' usually means", why: "General word meanings are the kind of thing a model has seen very often." }
      hint: "Which items are private to one organisation, or change by the hour?"
      explanation: Private records, live data and recent events must be supplied in the prompt or through a tool. General language knowledge is what the model is best at.
      section: what-a-model-cannot-know
      outcomes: [1]
    - type: true_false
      prompt: Telling a model "Do not make anything up" removes the risk of invented facts.
      answer: false
      feedback_true: "An instruction helps but it is not a guarantee. You still give the source, allow 'not stated', and test."
      hint: "Could you prove that an instruction alone works without testing?"
      explanation: Such an instruction can reduce the problem but cannot remove it. Combine it with the source text, an explicit way out, and tests with questions the source cannot answer.
      section: making-not-knowing-an-allowed-answer
      outcomes: [2]
    - type: single_choice
      prompt: Which instruction best makes a model admit a gap?
      options:
        - { text: "\"Answer only from the text below. If the text does not answer the question, reply exactly: NOT STATED.\"", correct: true }
        - { text: "\"Always give a helpful answer.\"", why: "This pushes the model to produce an answer even when it has none." }
        - { text: "\"Be accurate.\"", why: "It says nothing about what to do when the source is silent." }
      hint: "Which one defines a specific reply for the missing case?"
      explanation: The first one names the source and defines the exact reply for the missing-information case, so it can be tested.
      section: making-not-knowing-an-allowed-answer
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        A SACCO chatbot prompt says:

        ```text
        You are a helpful SACCO assistant. Answer the member's question about loans.
        ```

        A member asks, "What is the interest rate on the school fees loan?" The bot replies with a specific percentage that appears nowhere in any SACCO document. Why does this prompt fail?
      options:
        - { text: "It gives the model no source to answer from and no allowed way to say it does not know", correct: true }
        - { text: "The member's question was too short", why: "The question is clear. The fault is what the prompt supplies." }
        - { text: "The word 'helpful' is forbidden in prompts", why: "It is allowed. But 'helpful' with no source pushes the model to produce an answer." }
        - { text: "The model needs a longer name for the SACCO", why: "A longer name does not supply the missing facts." }
      hint: "Where in the prompt could the model have found the real rate?"
      explanation: The real rate is nowhere in the prompt, so the model supplies a plausible one. Add the policy text and an explicit reply for 'not stated', then test with questions the policy does not answer.
      section: worked-example-a-question-the-model-cannot-answer
      outcomes: [1, 2]
    - type: explain_why
      prompt: In your own words, why is a confident tone a poor way to judge whether an AI answer is true?
      hint: "Think about the difference between how a sentence sounds and whether it has been checked."
      explanation: The tone comes from how the text is produced, not from a check against facts. A false answer can be as fluent as a true one, so you verify against a source.
      section: fluent-is-not-the-same-as-true
      outcomes: [0]
---
## Fluent is not the same as true

::: retrieval Think first
Someone who has never been to your SACCO describes how its loan approval works, in a calm and detailed way. How would you decide whether to believe them?

---

You would check with the SACCO's own rules. A detailed, calm description can be completely invented, and the same is true of a model.
:::

A model is trained to produce text that fits patterns it has seen. When you ask a question, it produces a reply that looks like a good answer. That can be correct when the pattern comes from information it saw often. It can be wrong when it lacks the facts, and the reply can still look equally confident. People call this **hallucination**: a fluent, specific answer that is not supported by facts.

::: definition Hallucination
Output that reads as fluent and specific but is not supported by facts or by the source you provided. Also called fabrication.
:::

The practical rule: you never treat a model's answer as a fact because of how it sounds. You treat it as a draft, and you verify.

::: margin Not only numbers
Invented names, document titles, links and quotations are common too. Check them before you reuse them.
:::

## What a model cannot know

::: retrieval Think first
List three facts about your own life that no stranger could know unless you told them. Which would also be unknown to a model?

---

All of them. A model has no access to your private information, today's events, or anything outside what it was trained on or given.
:::

A plain model has no live access to the world. Without help it cannot know:

- **Your private data**: your SACCO's policies, a member's balance, your school's fee list.
- **Recent or live facts**: today's date or weather, a news story from this week, a current exchange rate.
- **Things that were never written down**: an unwritten office custom, a decision nobody recorded.
- **Exact quotations and references** it did not see in the prompt: it may produce text that looks like them.

You can supply these two ways. Put the text in the prompt (module 02 covers how), or connect a **tool** the model can call to fetch it (module 05 covers the risks). Either way the model works from something you can inspect.

## Worked example: a question the model cannot answer

*Illustrative. The reply is written by hand to show the pattern.*

A member asks: "What is the interest rate on the school fees loan?" The prompt has no policy text, and the reply states a specific rate.

| Before | After | Why it's better |
|---|---|---|
| "You are a helpful SACCO assistant. Answer the member's question." | "Answer only from the POLICY below." | The model has a source to work from |
| No policy in the prompt | The policy text, inside clear markers | The facts are in the prompt, so you can check them |
| No instruction for a gap | "If the POLICY does not answer, reply exactly: NOT STATED." | The gap has a defined, testable reply |

```text
Answer only from the POLICY below.
If the POLICY does not answer the question, reply exactly: NOT STATED.

POLICY:
Members may borrow up to three times their savings. Applications are reviewed by the loans committee.

QUESTION:
What is the interest rate on the school fees loan?
```

The invented policy above says nothing about a rate, so the correct reply is `NOT STATED`. If you get a rate back, the prompt failed the test. Writing a question the source cannot answer is how you test this.

## Making not knowing an allowed answer

::: retrieval Think first
Why would a model be more likely to invent an answer if every example you showed it gave a confident answer and none said "I don't know"?

---

It learns from the examples that an answer is always expected. If no example shows an admission of a gap, giving one looks wrong. You must show it as acceptable.
:::

Three steps make a gap visible instead of hidden:

1. **Provide the source** the answer must come from, in the prompt.
2. **Restrict the answer** to that source, and give a **fixed reply** for the missing case (for example `NOT STATED`), so a program or a person can detect it.
3. **Test the gap.** Ask at least two questions the source cannot answer and check that you get the fixed reply each time. Also ask a question it can answer, to check it does not refuse everything.

These steps reduce invention and make it measurable. They do not make it impossible, which is why module 02 teaches you to build a test set.

::: project milestone=design
If your capstone has an AI feature, write the exact reply it gives when its source does not answer, and the reply for a request outside its scope.
:::

## Try it

::: checkpoint Try it
Write a three-line invented SACCO policy in your prompt notebook. Ask your AI assistant two questions the policy answers and two it does not. First without the source-only instruction, then with the "Answer only from the POLICY" instruction and a fixed reply for the gap. Record which questions it invented answers for in each case.
:::

## Sources

::: retrieval Think first
Why should you cite your provider's own guidance on grounding rather than a social media post?

---

The provider's guidance describes what their model supports and is kept up to date. Posts can be old or wrong about a specific model.
:::

- Your AI provider's prompt engineering guide: sections on reducing fabricated answers, using reference text, and allowing the model to say it does not know.
- OWASP Top 10 for Large Language Model Applications: the entry on misinformation (overreliance on generated content).
