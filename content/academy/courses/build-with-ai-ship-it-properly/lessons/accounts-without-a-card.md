---
slug: accounts-without-a-card
title: Accounts without a card
estimated_minutes: 25
outcomes:
  - Open a Git hosting account and protect it with two-factor sign-in
  - Choose free tiers that need no payment card, and record each tier and the date you checked it
prerequisites_text:
  - An email address you can open on your phone
requires: [your-study-budget]
review_status: draft
competencies:
  - { slug: open-accounts-safely, outcomes: [0, 1] }
summary: |
  - The course needs only a few kinds of tool: a **Git host**, an **editor**, a **static host**, later an **AI assistant** and a **hosted PostgreSQL database**.
  - **Never enter a payment card.** Every required tool has a free tier without one. If a sign-up asks for a card, stop and ask in the study group.
  - Turn on **two-factor sign-in** for your Git host. Your account will hold your code, your history and, later, your deployment settings.
  - Free tiers change. Keep a **stack note**: which tier, its main limits, and the date you checked.
next_step: |
  Next: **Your first live page**. Put a page of your own on the web.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: You are signing up for a tool the course recommends, and it asks for a card "to verify your identity". What do you do?
      options:
        - { text: "Stop, and ask in the study group which free option needs no card", correct: true }
        - { text: "Enter the card, because verification is free", why: "A card on file can be charged when usage or billing rules change. The course never needs one." }
        - { text: "Use a friend's card instead", why: "That moves the risk to your friend, and it is still a card on file." }
      hint: "What does the course promise about payment cards?"
      explanation: No required part of this course needs a card. If a sign-up asks for one, the tier or the tool has changed, and the stack note needs updating.
      section: never-enter-a-payment-card
      outcomes: [1]
    - type: multiple_select
      prompt: Which belong in your stack note? Select all that apply.
      options:
        - { text: "The tool and the name of the tier you use", correct: true }
        - { text: "The main limits of that tier", correct: true }
        - { text: "The date you checked them", correct: true }
        - { text: "Your password, so you do not forget it", why: "Passwords never go in notes, files or chat. Use a password manager or your phone's built-in one." }
      hint: "Which items help you notice when a free tier changes?"
      explanation: Tool, tier, limits and the date checked. That is enough to notice when something changes, and it contains nothing secret.
      section: your-stack-note
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        A learner's stack note reads:

        ```text
        AI assistant: free tier, unlimited
        Database: free, forever
        ```

        Three months later their app stops working. What is wrong with the note?
      options:
        - { text: "It records no tier names, no limits and no date, so nobody could see the tiers had changed", correct: true }
        - { text: "Free tiers never change, so the app must have a bug", why: "Free tiers changed several times during 2026 alone. A dated note is how you notice." }
        - { text: "The note should list the password for each account", why: "Never write passwords in notes. They are not what was missing here." }
        - { text: "It names too many tools", why: "Two lines is not too many. The problem is what each line leaves out." }
      hint: "If a tier changed, how would this note help you see it?"
      explanation: '"Unlimited" and "forever" are not facts you can check. Record the tier name, its limits and the date, then re-check them every quarter.'
      section: your-stack-note
      outcomes: [1]
    - type: true_false
      prompt: Two-factor sign-in matters less for a Git account than for an email account.
      answer: false
      feedback_true: "Your Git account will hold your code, its history and your deployment settings. Taking it over gives someone control of your live site."
      hint: "What could someone do with your Git account once your site deploys from it?"
      explanation: Whoever controls your Git account controls your code and what gets deployed. Protect it at least as well as your email.
      section: protect-your-git-account
      outcomes: [0]
    - type: explain_why
      prompt: In your own words, why does this course name tool categories in lessons and put product names on one dated page?
      hint: "What happened to free tiers during 2026?"
      explanation: Products, prices and free tiers change every few months, but the engineering skills do not. Keeping product names on one dated page means a change only needs one update, and the lessons stay correct.
      section: what-you-need
      outcomes: [1]
---
## What you need

::: retrieval Think first
Before reading on, guess how many different tools you need to build and deploy a small web app with a database.

---

Fewer than most people expect: somewhere to keep your code (a Git host), something to edit it with, somewhere to put it on the web, and later a database and an AI assistant. That is the whole list.
:::

This course uses **kinds** of tools, not particular products:

| Kind of tool | What it is for | When you need it |
|---|---|---|
| Git host | Keeps your code and its history online | Now |
| Editor | Where you write code | Now (in the browser) and from module 03 on a laptop |
| Static host | Puts a plain web page on a public address | Now |
| AI coding assistant | Explains and drafts code that you then check | Module 01 onward |
| Hosted PostgreSQL | Your app's database | Module 03 onward |

Lessons say "your Git host" or "your AI assistant", not a brand. Product names live in one place, the **stack card** below, with the date it was checked.

::: margin Why only one page names products
In 2026 alone, one large provider ended a free coding-assistant tier, another moved its assistant to credit-based billing, and a database host changed its free limits. A lesson that named them would already be out of date.
:::

## Never enter a payment card

::: retrieval Think first
Why might a "free" sign-up still ask for a card?

---

So it can charge you once you pass a limit, or after a trial ends. With a card on file, a change in billing rules can become a bill.
:::

Every tool this course **requires** has a free tier that needs no card. If a sign-up asks for one:

1. Stop. Do not enter it, and do not borrow someone else's.
2. Ask in the study group. The tier may have changed, or there may be another free option.
3. Tell us, so the stack card can be updated.

## Protect your Git account

::: retrieval Think first
Later in the course, your live app will deploy every time you push to your repository. Who effectively controls your live app?

---

Whoever controls your Git account. That is why it deserves two-factor sign-in.
:::

Open an account with the Git host on the stack card, then turn on **two-factor sign-in** in its security settings straight away. Use an authenticator app if you can. SMS codes are better than nothing. Save the recovery codes somewhere offline (written down is fine) and never in a repository.

## Your stack note

::: retrieval Think first
A free tier you rely on changes in March. How would you know?

---

Only if you wrote down what it was and when you checked. That is the stack note.
:::

Create a note in your journal called **Stack note**. For each tool, write the tool, the tier, its main limits and the date you checked. You will add the database and the AI assistant when you reach them.

**Stack card (checked 14 November 2026).** Re-checked every quarter. If anything here no longer matches what you see, tell us.

| Kind of tool | Course default | Card needed? | Notes |
|---|---|---|---|
| Git host | GitHub Free | No | Free accounts can publish web pages only from **public** repositories |
| Editor | Your Git host's in-browser editor; VS Code on a laptop from module 03 | No | |
| Static host | GitHub Pages (built into the Git host) | No | Publishes from a public repository |
| AI coding assistant | GitHub Copilot Free, or another approved assistant with a no-card free tier | No | Monthly limits apply; module 01 covers how to use them well |
| Hosted PostgreSQL | Neon Free | No | Scales to zero when idle and may delete long-inactive projects; module 03 covers this |

## Try it

::: checkpoint Try it
Open your Git host account, turn on two-factor sign-in, and save the recovery codes offline. Then write your stack note with today's date. If anything asked you for a card, stop and post in the study group before continuing.
:::
