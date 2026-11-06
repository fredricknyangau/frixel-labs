---
slug: lesson-a
title: Lesson A
estimated_minutes: 5
outcomes:
  - Pick the right answer
  - Pick all the right answers
prerequisites_text: []
requires: []
review_status: draft
setup_guide: demo-guide
summary: Lesson A is about choosing answers.
next_step: Continue with **Lesson B**.
quiz:
  pass_mark: 100
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which of these is a prime number?
      options:
        - { text: "4", why: "4 is divisible by 2, so it has three divisors." }
        - { text: "7", correct: true }
        - { text: "9" }
      hint: How many divisors does your choice have?
      explanation: 7 has exactly two divisors, 1 and 7.
      section: what-is-prime
      outcomes: [0]
    - type: multiple_select
      prompt: Which of these are even?
      options:
        - { text: "2", correct: true }
        - { text: "3" }
        - { text: "4", correct: true }
        - { text: "5" }
      explanation: Even numbers divide by 2.
      section: what-is-prime
      outcomes: [1]
    - type: true_false
      prompt: Zero is a prime number.
      answer: false
      hint: Is 0 greater than 1?
      feedback_true: 0 is not greater than 1.
      explanation: Primes are greater than 1.
      section: what-is-prime
      outcomes: [0]
---
## What is prime

A prime number has exactly two divisors.

::: definition Prime
A natural number greater than 1 with no divisors other than 1 and itself.
:::

```sql
SELECT 1 + 1;
```

::: margin Why it matters
Primes are the building blocks of integers.
:::

::: retrieval Think first
Before reading on: what is the smallest prime?

---

It is 2, the only even prime.
:::

::: project milestone=design
Sketch how you would store primes.
:::
