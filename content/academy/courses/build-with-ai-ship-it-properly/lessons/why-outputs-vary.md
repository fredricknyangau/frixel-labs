---
slug: why-outputs-vary
title: Why outputs vary
estimated_minutes: 25
outcomes:
  - Explain why the same prompt can produce different outputs on different runs
  - Say which settings and prompt choices reduce variation, and why they cannot remove it
  - Decide how much variation a given task can tolerate, and test for it
prerequisites_text:
  - "Lesson: What a model reads and writes"
requires: [what-a-model-reads-and-writes]
review_status: draft
competencies:
  - { slug: explain-model-limits, outcomes: [0] }
  - { slug: control-variation, outcomes: [1, 2] }
summary: |
  - A model **chooses each next token from a set of likely options**. That choice involves chance, so runs can differ.
  - Many tools let you **reduce the randomness**. That makes output more repeatable, not guaranteed identical, and not more correct.
  - A **clearer prompt** narrows the set of likely replies more than any setting does.
  - Decide per task how much variation is acceptable. A friendly greeting can vary. A fee amount cannot.
  - **Run it several times** before you trust one good result.
next_step: |
  Next: **Why models invent facts**. A fluent answer is not necessarily a true one.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: You send the same prompt twice and get two different replies. What is the most accurate explanation?
      options:
        - { text: "The model picks each next token from likely options, and that involves chance", correct: true }
        - { text: "The tool is broken", why: "Different runs are normal behaviour for these models, not a fault." }
        - { text: "The model learned from your first message and changed", why: "A single request does not change the model. The variation comes from how output is chosen." }
        - { text: "The second reply is always the better one", why: "Later is not better. Each run is a separate draw." }
      hint: "Think about what 'likely' means when several tokens are almost equally likely."
      explanation: At each step the model has a spread of likely next tokens and one is chosen, with some chance involved. Small differences early in the reply can lead to quite different replies.
      section: output-is-chosen-from-probabilities
      outcomes: [0]
    - type: single_choice
      prompt: You lower the randomness setting to its minimum. What can you honestly say?
      options:
        - { text: "Output is usually more repeatable, but I still must test it and it can still be wrong", correct: true }
        - { text: "Output is now guaranteed identical every time", why: "Providers do not promise identical output in every case. Check their documentation, and test." }
        - { text: "Output is now correct", why: "Repeatable and correct are different. A wrong answer can be repeated every time." }
        - { text: "The prompt no longer matters", why: "The prompt matters most. Settings only change how a choice is made from what the prompt allows." }
      hint: "Is 'same every time' the same as 'right'?"
      explanation: Lower randomness narrows the choice, which usually makes output more repeatable. It does not make it correct, and it is not a guarantee of identical output.
      section: settings-that-change-the-spread
      outcomes: [1]
    - type: true_false
      prompt: If a prompt gave a good answer once, it is ready for production.
      answer: false
      feedback_true: "One good run could be luck. You need to see the behaviour across several runs and several inputs."
      hint: "How many times would you need to see it work before you were confident?"
      explanation: One good run proves very little. Run the prompt several times on several inputs, and record how often it behaves as required.
      section: designing-for-variation
      outcomes: [2]
    - type: multiple_select
      prompt: Which of these tasks need very little variation? Select all that apply.
      options:
        - { text: "Quoting the late-payment fee from a fee policy to a member", correct: true }
        - { text: "Returning a status code your program reads", correct: true }
        - { text: "Suggesting three friendly subject lines for a newsletter", why: "Variation is a feature here. Several different suggestions are useful." }
        - { text: "Brainstorming names for a community meeting", why: "Different ideas on each run help. This task tolerates variation." }
      hint: "Which outputs would break something, or hurt someone, if they changed between runs?"
      explanation: When a program or a member depends on the exact value, variation is a risk. Where you want options, variation helps.
      section: designing-for-variation
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        A SACCO support prompt says:

        ```text
        Tell the member what time the office opens.
        ```

        Run five times it gives "8am", "8:00", "from 8 in the morning", "8 o'clock" and "around 8". Your program must show a clock time. Why does this prompt fail?
      options:
        - { text: "The prompt does not fix the output format, so every phrasing is allowed", correct: true }
        - { text: "The model is guessing the opening time and getting it wrong each time", why: "All five agree on the hour. The trouble is the form of the answer, not its content." }
        - { text: "The randomness setting is too high, and lowering it fixes the problem", why: "Lowering it may reduce the spread, but the prompt still allows many forms. The format must be specified." }
        - { text: "Five runs are too few to judge", why: "Five runs are enough to show the variation. The fix is in the prompt." }
      hint: "What does the prompt say about how the answer must look?"
      explanation: The prompt allows any wording, so the model uses many. State the exact format, for example "Answer only with a 24-hour time such as 08:00", and test it again.
      section: worked-example-the-same-prompt-five-times
      outcomes: [1, 2]
    - type: explain_why
      prompt: In your own words, why is lowering the randomness setting not a replacement for writing a clear prompt?
      hint: "Which narrows the set of allowed replies more: a setting, or a precise instruction?"
      explanation: A setting only changes how a choice is made among replies the prompt already allows. A precise prompt removes most of the wrong replies from the set in the first place. Both together are better than either alone.
      section: settings-that-change-the-spread
      outcomes: [1]
---
## Output is chosen from probabilities

::: retrieval Think first
When you complete the sentence "Please send the money by ...", more than one ending is sensible. Write two. If you had to pick one at random weighted by how likely each is, would you pick the same each time?

---

No. When several endings are likely, chance decides, and a model works the same way at every step of a reply.
:::

A language model writes one token at a time. At each step it works out how likely each possible next token is, then **chooses one**. If one token is far more likely than the rest, it is almost always chosen. If several are close, which one is chosen can change from run to run. Because every token depends on the ones before it, a small difference early on can lead to a quite different reply.

::: definition Non-deterministic
A system is **non-deterministic** when the same input can produce different outputs. Language model replies usually are, unless you take steps to reduce it, and even then you cannot assume identical output.
:::

::: margin Not a bug
Variation is how these models are designed to work. Your job is to decide how much you can accept.
:::

## Settings that change the spread

::: retrieval Think first
If a dial controlled how adventurous the model was when choosing the next token, which direction would you turn it for a legal summary, and which for a poem?

---

Towards cautious for the legal summary and towards adventurous for the poem. Many tools offer a setting like this.
:::

Many tools and APIs expose a setting that controls how random the choice is (often called temperature) and sometimes others that limit the options considered. The names, ranges and defaults differ between providers, so read the documentation for the model you use. In general:

- A **lower** setting makes the most likely token win more often, so output is more repeatable.
- A **higher** setting spreads the choice, so output is more varied.

Three things to remember. Lower randomness does **not** make an answer correct. It usually does not guarantee identical output. And a clear prompt does more than any setting, because it removes wrong replies from the set of likely ones.

## Worked example: the same prompt five times

*Illustrative. The replies below were written by hand to show the pattern, not copied from a model. Run the real test yourself in the Try it section.*

Prompt, run five times:

```text
Tell the member what time the office opens.
```

```text
8am | 8:00 | from 8 in the morning | 8 o'clock | around 8
```

| Before | After | Why it's better |
|---|---|---|
| "Tell the member what time the office opens." | "Answer with the opening time only, in 24-hour format like 08:00." | One allowed form, so every run can match |
| No source for the time | "The office opens at 08:00." in the prompt context | The model does not have to guess the fact |
| Judge by reading one reply | Run five times and count how many match exactly | You measure the variation instead of hoping |

After the change you still run it several times. If four of five match and one adds extra words, tighten the format again.

## Designing for variation

::: retrieval Think first
Name one reply from a SACCO assistant that must never vary between runs, and one where variation is fine.

---

Never: a loan repayment amount or a deadline. Fine: the wording of a polite greeting. Decide per output.
:::

Decide for each output how much variation you can accept:

- **Exact**: a value a program reads or a member relies on (amounts, dates, codes). Specify the format, reduce randomness, and validate it in code. Module 3 covers validation.
- **Same meaning, different words**: a short answer where wording can differ but content must not. Test for the content.
- **Open**: ideas, drafts, subject lines. Variation helps.

Then test properly: run the prompt several times on several inputs, and record how many runs behave as required. One good run proves little.

::: project milestone=requirements
For each output your capstone gets from a model (generated code counts), mark it Exact, Same meaning, or Open. This becomes part of your requirements.
:::

## Try it

::: checkpoint Try it
Pick a short, harmless prompt such as "Write one sentence welcoming a new SACCO member." Run it five times in your AI assistant. Paste each reply into your prompt notebook. Then add a rule ("Use exactly 12 words and start with Karibu") and run it five times again. Write down which version varied more, and what the rule changed.
:::

## Sources

::: retrieval Think first
Where would you find out whether a particular model guarantees the same output for the same input?

---

In the provider's documentation for that model, where it describes sampling settings and any limits on repeatability.
:::

- Your AI provider's documentation: parameters that control randomness (temperature and related settings) and any note about repeatable output.
