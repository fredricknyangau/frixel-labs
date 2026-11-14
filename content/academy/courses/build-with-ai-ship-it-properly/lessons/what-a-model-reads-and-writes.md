---
slug: what-a-model-reads-and-writes
title: What a model reads and writes
estimated_minutes: 25
outcomes:
  - Explain what a token is and why model limits are counted in tokens, not words
  - Describe the context window as one budget shared by your input and the model's reply
  - Decide what to trim, split or summarise when a task does not fit
prerequisites_text:
  - An account with any AI assistant
requires: []
review_status: draft
competencies:
  - { slug: explain-model-limits, outcomes: [0] }
  - { slug: budget-context, outcomes: [1, 2] }
summary: |
  - A model reads and writes **tokens**: pieces of text, not words. Different models split text differently.
  - The **context window** is the most the model can handle at once. Your instructions, your data and the reply all count against it.
  - When a task does not fit, **trim, split or summarise on purpose**. Do not let the tool cut text for you without telling you.
  - Look up the real limit and the tokenizer in your provider's documentation. Do not rely on rules of thumb for a production feature.
next_step: |
  Next: **Why outputs vary**. The same prompt can give different answers. You will see why, and what you can control.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: A model's limit is stated in tokens. What is a token?
      options:
        - { text: "A piece of text the model reads and writes, which can be a whole word, part of a word or punctuation", correct: true }
        - { text: "Exactly one word", why: "Words are often split into several tokens, and short words may be one. Counting words gives only a rough guess." }
        - { text: "Exactly one character", why: "Some tokens are single characters, but many are longer pieces of text." }
        - { text: "A secret key that logs you in to the tool", why: "That is an API token, a different thing. Here a token is a unit of text." }
      hint: "Think about how a long word such as 'contributions' might be handled."
      explanation: Models split text into tokens. A token may be a word, part of a word, or punctuation, and the split depends on the model.
      section: text-becomes-tokens
      outcomes: [0]
    - type: single_choice
      prompt: You have a 6,000-token limit (an invented number). Your input is 5,500 tokens and you want a 1,000-token reply. What is the problem?
      options:
        - { text: "Input and reply share the same budget, and 5,500 + 1,000 is more than 6,000", correct: true }
        - { text: "There is no problem, because only the input counts", why: "In most designs the reply counts against the window as well. Check the provider's documentation for the exact rule." }
        - { text: "The reply is free, but the input must be below 1,000", why: "There is no such split. The two together must fit." }
      hint: "Add the input and the reply together."
      explanation: The window is one budget. Input plus reply must fit, so you need to shorten the input or accept a shorter reply.
      section: the-context-window
      outcomes: [1]
    - type: true_false
      prompt: If a pasted document is too long, the tool will always tell you clearly that it was cut.
      answer: false
      feedback_true: "Behaviour differs between tools. Some return an error, some cut text quietly. Never assume you will be told."
      hint: "Could you tell from the reply alone whether the first half of the document was read?"
      explanation: Some tools stop with an error, others drop text without a clear warning. Check the size before you send, and test that the part you care about is used.
      section: what-to-do-when-it-does-not-fit
      outcomes: [2]
    - type: multiple_select
      prompt: A long M-Pesa statement does not fit. Which are sound ways to deal with it? Select all that apply.
      options:
        - { text: "Split it by month and process each month separately", correct: true }
        - { text: "Remove columns you do not need for the task before sending", correct: true }
        - { text: "Send it anyway and hope the important lines are kept", why: "You cannot tell which lines were dropped. That is a silent failure." }
        - { text: "Delete the instructions to make room", why: "The instructions are the most important part. Trim the data, not the task." }
      hint: "Which choices keep you in control of what is left out?"
      explanation: Reduce the data on purpose, by splitting or removing what you do not need. Keep the instructions, and never rely on the tool to choose what to drop.
      section: what-to-do-when-it-does-not-fit
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        You paste a full year of M-Pesa statement lines and ask:

        ```text
        Summarise my spending by category for the whole year.
        ```

        The reply only mentions spending from the last few months and never mentions the earlier ones. Why does this prompt fail?
      options:
        - { text: "The statement plus the reply did not fit in the context window, so the early lines were cut or not used", correct: true }
        - { text: "The model forgot the early months because it is lazy", why: "A model has no laziness to blame. A missing part of the input points to a size limit or to how the tool handled it." }
        - { text: "The word 'Summarise' is not allowed for long text", why: "No word is banned for long text. The size of the input is the issue." }
        - { text: "The model cannot read M-Pesa statements at all", why: "It reads the later lines fine, so format is not the problem." }
      hint: "Which part of the statement is missing, the first part or the last part, and what does that suggest about size?"
      explanation: The statement and reply together exceeded the budget, so part of the input was dropped. Split it by month, summarise each, then combine the summaries.
      section: worked-example-a-statement-that-does-not-fit
      outcomes: [1, 2]
    - type: explain_why
      prompt: In your own words, why is counting words not a safe way to check whether a document fits in a model's context window?
      hint: "Think about what a token is, and about text in more than one language."
      explanation: Limits are counted in tokens, and tokens are not words. The same text can produce different token counts for different models and languages, so a word count is only a rough guess. Use the provider's tokenizer or documentation for the real number.
      section: text-becomes-tokens
      outcomes: [0]
---
## Text becomes tokens

::: retrieval Think first
Before you read on: a model has to turn your sentence into numbers it can work with. What is the simplest way you can think of to cut a sentence into pieces? What problems would that cause for long or rare words?

---

You could cut at every space (words) or at every character. Words cannot cover names, typos or new words, and characters make everything very long. Models use a middle path: pieces called **tokens**.
:::

A language model does not read letters or words the way you do. It reads a sequence of **tokens**, and it writes its reply one token at a time. A token may be a whole common word, a piece of a longer word, a number, or punctuation.

::: definition Token
A **token** is a unit of text that a model reads or writes. Limits, speed and cost for a model are usually counted in tokens, not in words or characters.
:::

How text is cut into tokens depends on the model. The same sentence can have a different token count in two different models, and text in different languages often needs a different number of tokens for the same meaning. If you build for English and Swahili users, measure both instead of assuming they cost the same.

::: margin Count, do not guess
Many providers publish a tokenizer tool or a token-counting function. Use it for real measurements.
:::

## The context window

::: retrieval Think first
Imagine a desk with a fixed size. You must put your instructions, the documents and the space for your answer all on it. What happens when the documents are too big?

---

Something has to leave the desk. The **context window** works like that desk: instructions, data and the reply all share one fixed budget.
:::

The **context window** is the largest amount of tokens a model can work with in one go. Everything counts against it: your instructions, any examples, the documents you paste, earlier messages in the conversation, and the reply the model writes. If your tool keeps the conversation history, that history uses the budget too.

::: definition Context window
The most tokens, counted across input and output together, that a model can handle in a single request. The exact limit and the exact rule are in the provider's documentation and differ between models.
:::

Two consequences follow. First, a very long input leaves little room for the reply. Second, when the budget is exceeded, something is lost: depending on the tool you may get an error, or part of the input may be dropped.

## Worked example: a statement that does not fit

*Illustrative. The limit below is invented to show the method. Look up the real limit for your own model.*

A SACCO member wants a summary of a year of M-Pesa statement lines. Suppose the limit is 6,000 tokens, the instructions take 300, and you want a reply of up to 700. That leaves 5,000 tokens for data. A full year is about 12,000 tokens of statement lines. It does not fit.

| Before | After | Why it's better |
|---|---|---|
| One prompt with the whole year | Twelve prompts, one per month | Each request fits, and you know exactly what was sent |
| "Summarise my spending by category" | "Summarise this month by category, as a list of category and total" | A fixed small output keeps the reply short |
| Trust the single reply | Combine the twelve small summaries in a final request | The final request is short, and each step can be checked |

```text
Step 1 (x12): statement lines for one month -> list of category and total
Step 2 (x1):  the twelve lists -> one yearly list, with totals added
```

::: warning Check the reply, not just the size
Even after splitting, check one month by hand. A summary that looks tidy can still contain a wrong total.
:::

## What to do when it does not fit

::: retrieval Think first
You must use a long document and cannot get a bigger window. Write down two ways to make the input smaller without losing what matters.

---

You can remove what the task does not need (columns, old messages, boilerplate), or split the document and combine partial results. Either way, you choose what is left out.
:::

You have four main options, from simplest to most work:

1. **Trim**: remove anything the task does not need, such as unused columns, signatures or old messages.
2. **Split**: process the document in parts that each fit, then combine the results.
3. **Summarise first**: summarise each part, then work on the summaries. Some detail is lost, so check that nothing you need was dropped.
4. **Retrieve**: send only the passages relevant to the question.

Whichever you pick, test that the information you care about is actually used. Put a known fact near the start of the input and check that the reply reflects it.

::: project milestone=discovery
In your capstone discovery notes, write down the biggest thing you will hand a coding assistant at once (a file, a schema, an error log), and whether it could fit in one request.
:::

## Try it

::: checkpoint Try it
In your prompt notebook, write one real or invented document about 20 lines long (a short M-Pesa statement or a school fee list). Ask your AI assistant to list every line that mentions a specific name. Then paste it again with five times as many lines and ask the same. Write down what changed, and whether the tool told you about any limit. Do not paste real personal data: invent the lines.
:::

## Sources

::: retrieval Think first
Before you rely on a number about a model's limits: where would you look, and why not a blog post from last year?

---

In the provider's own documentation for the exact model, because limits and rules change. An old post may be wrong today.
:::

- Your AI provider's documentation: sections on tokens, tokenizers and context windows or context length for the model you use.
- Your provider's documentation on how it handles input that is too long (error or truncation).
