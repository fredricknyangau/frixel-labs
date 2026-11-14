---
slug: your-study-budget
title: "Your study budget: data, device and time"
estimated_minutes: 20
outcomes:
  - Choose how you will take the course (laptop, shared laptop or phone) and say which modules need a laptop
  - Estimate the data a study session uses, buy a bundle before you start, and measure what the session actually used
prerequisites_text:
  - A phone or laptop with a web browser
requires: []
review_status: draft
competencies:
  - { slug: plan-study-setup, outcomes: [0, 1] }
summary: |
  - There are three ways to take the course: **full laptop**, **shared laptop** or **phone only**. Modules 00 to 02 work on a phone. From module 03 you need a laptop, your own or a scheduled one.
  - Data is part of your budget. **Out-of-bundle browsing is far more expensive than a bundle**, so buy the bundle before the session, not during it.
  - Lessons are text first. Video is optional and always has a transcript.
  - **Measure** one real session with your phone's data counter. Plan from your number, not from a guess.
next_step: |
  Next: **Accounts without a card**. Open the few free accounts the course uses, safely.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: You have a smartphone every day and can use a cousin's laptop on Saturdays. Which plan fits the course?
      options:
        - { text: "Shared laptop: modules 00 to 02 on the phone, and laptop work from module 03 on Saturdays", correct: true }
        - { text: "Phone only for the whole course, including the capstone", why: "Modules 03 to 06 involve several files, a database and tests. They are not realistic on a small touch screen." }
        - { text: "Wait until you own a laptop before starting", why: "Modules 00 to 02 work on a phone, so you can start now and plan laptop time for later." }
      hint: "Which modules work well on a phone, and which need a bigger screen?"
      explanation: Shared laptop is exactly this pattern. Study and write on the phone, and do the multi-file work in scheduled laptop sessions from module 03.
      section: three-ways-to-take-this-course
      outcomes: [0]
    - type: true_false
      prompt: Buying a data bundle after you notice your airtime dropping costs the same as buying it before the session.
      answer: false
      feedback_true: "Usage before the bundle is charged at the out-of-bundle rate, which costs far more per megabyte."
      hint: "What rate are you charged for the megabytes you used before the bundle existed?"
      explanation: Data used before the bundle is bought is billed out of bundle. Buy first, then start.
      section: data-is-part-of-your-budget
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        A learner planned a 90-minute text lesson and expected it to use very little data. Afterwards their phone's data counter showed this:

        ```text
        Browser            38 MB
        Video app         410 MB
        App store updates 260 MB
        ```

        Why did the session cost so much more than expected?
      options:
        - { text: "Other apps used data in the background while they studied", correct: true }
        - { text: "The lesson page itself used 708 MB", why: "The browser, which showed the lesson, used 38 MB. The rest came from other apps." }
        - { text: "Text lessons always use more data than videos", why: "Text is much lighter than video. Here the video app used ten times more than the browser." }
        - { text: "The data counter is wrong", why: "There is no reason to doubt it. It shows exactly where the data went." }
      hint: "Which line is the lesson, and which lines are not?"
      explanation: The lesson used 38 MB. Auto-playing video and app updates used the rest. Turn off background updates and auto-play before a session.
      section: worked-example-measuring-one-session
      outcomes: [1]
    - type: explain_why
      prompt: In your own words, why should you measure one real session instead of trusting an estimate?
      hint: "Think about the worked example. What did the estimate miss?"
      explanation: An estimate only covers what you expect to happen. A measurement shows what actually used data on your phone, including background apps, and gives you a number to budget with.
      section: worked-example-measuring-one-session
      outcomes: [1]
---
## Three ways to take this course

::: retrieval Think first
Picture yourself in week 6, building an app with several files, a database and tests. What device are you using, and where?

---

If the answer is "a phone on a matatu", plan now for laptop time later. That is the kind of decision this lesson helps you make in advance.
:::

You can take this course in one of three ways. Pick one now. You can change it later.

| Mode | What you have | How the course works for you |
|---|---|---|
| Full laptop | A laptop and enough data | Every module, at your own pace |
| Shared laptop | A phone most days, a laptop sometimes | Modules 00 to 02 on the phone; modules 03 to 06 in scheduled laptop sessions |
| Phone only | A smartphone and some data | Modules 00 to 02 on the phone. From module 03 you need scheduled access to a laptop. |

Modules 00 to 02 are mostly reading, writing, predicting and reviewing. All of that works on a phone. From module 03 you work with a database, several files and automated tests, which are not realistic on a touch screen. If you do not have a laptop, say so in the study group early, so a shared session can be planned.

::: margin Honest limits
We do not claim the whole course works on a phone. It does not, and saying so up front is better than finding out in week 6.
:::

## Data is part of your budget

::: retrieval Think first
Your airtime drops by a few hundred shillings during one study session. Name two things that could have caused it.

---

Common causes: using data before you bought a bundle (billed out of bundle, which is expensive), and apps updating or playing video in the background.
:::

On Kenyan prepaid plans, data used **without** a bundle is charged out of bundle, and that rate is many times more expensive per megabyte than a bundle. One provider's out-of-bundle rate was reported at 4.30 shillings per MB in 2026. Prices change, so check your provider's current tariff before you rely on any figure.

Three habits keep the cost down:

1. **Buy the bundle first.** Check that it is active before you open a lesson.
2. **Stop background data.** Turn off automatic app updates and video auto-play before a session.
3. **Install big things on Wi-Fi.** In later modules you will download tools and packages. Do that on Wi-Fi or a cheap off-peak bundle, never out of bundle.

Lessons in this course are text first. When a video exists, it has a transcript, so you never need to stream it to learn the material. Video data is easy to estimate: megabytes ≈ megabits per second × seconds ÷ 8. So 10 minutes (600 seconds) at 0.6 Mbps is about 45 MB.

## Worked example: measuring one session

*A worked example with invented figures. Your numbers will differ, which is the point.*

Before a session, Akinyi opens her phone's data usage screen and writes down the total. She buys a daily bundle, turns off app updates and auto-play, and studies for 50 minutes using the Academy timer. Afterwards she checks again:

```text
Before the session   2,310 MB used this month
After the session    2,348 MB used this month
This session            38 MB  (browser only)
```

Now she has a real number. Thirty sessions like this one would use a little over 1 GB, which she can plan for. Without the measurement she would be guessing.

::: tip Time is a budget too
Most learners in a cohort like this can manage 6 to 8 hours a week: two or three 50-minute lesson sessions, one or two practical sessions, and a weekly study group. That is a planning figure, not a promise. The pilot will measure what learners actually spend.
:::

## Try it

::: checkpoint Try it
Choose your mode (full laptop, shared laptop or phone only) and write it in your journal. If you will need a laptop from module 03, write down where you will get one. Then measure your next study session: note the data counter before and after, and record the number in your journal.
:::
