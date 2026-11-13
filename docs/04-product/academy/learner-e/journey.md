# Learner journey (slice E8)

How a learner moves through the Academy, and how the app is grouped around it. Companion to [`api-contract.md`](api-contract.md) section 7.

```mermaid
flowchart TD
  A[Request access] --> B[Approval email]
  B --> C[Create account from the invite]
  C --> D[Sign in]
  D --> E{First visit?}
  E -- yes --> F[Welcome: two questions]
  F -- new to tech --> G[Start here: setup guide]
  F -- otherwise --> H
  G --> H[Dashboard: one primary action + next study window]
  E -- no --> H
  H --> I[Plan]
  I --> J[Focus]
  J --> K[Check]
  K --> L[Reflect]
  L --> M[Session logged]
  M --> H
  H -. between sessions .-> N[Review: spaced repetition]
  H -. between sessions .-> O[Path: roadmap, courses, lessons]
  H -. between sessions .-> P[Journal]
  O --> Q[Capstone]
  Q --> R[Portfolio]
  R --> S[Share the link]
```

## Stages

1. **Request access, approval, account, sign in.** A request is approved by staff, the learner gets an invite, creates an account and signs in.
2. **First visit.** Two questions, each with the reason it is asked: "How much have you built with code?" (routes new-to-tech learners to Start here) and "What do you want to be able to do?" (stored on their private profile, shown on the dashboard). Everything else defaults (notebook look, 25 min focus, no weekly target) and lives in Profile; a one-time dashboard tip points there.
3. **Every visit.** The dashboard shows one primary action ("Start a 25-min session" on the next lesson, or "Start my own session") and the next study window with a Start now link.
4. **A session: Plan, Focus, Check, Reflect, Done.** The server records each step in order. Future steps show as locked ("Finish Plan first"). Plan needs a goal or a lesson; Focus needs a completed focus block (finishing early counts); Check needs a submitted lesson check (a wrong answer counts and offers a retry) or has none to submit; Reflect needs a saved journal line. The session is logged only when all four are done, and a reload returns to the right step.
5. **Between sessions.** Review (spaced repetition), Path (roadmap and courses; lessons in a path unlock in order), Journal.
6. **Later.** Capstone, Portfolio, then share the public link.

## Navigation: four areas

| Group | Contains | Compact bottom nav |
|---|---|---|
| **Today** | Dashboard, Today's session, Start my own session | Today |
| **Path** | Roadmap, courses, lessons, guides, capstone | Path |
| **Review** | Spaced review (placement later) | Review |
| **Me** | Journal, Portfolio, Method trial, Profile, Your feedback, Sign out | Me (opens a sheet) |

The desktop sidebar shows the same four groups with headings. The current page highlights its group (a lesson highlights Path). Method trial lives under Me: it is an experiment about the learner's own study habits.

## Rules the server enforces

- Session steps run in order and are recorded on the study session (`plan_done_at`, `focus_done_at`, `check_done_at`, `reflect_done_at`); `complete` answers 409 until all four are set.
- In a learning path, lesson n+1 is locked until lesson n is complete (a lesson with a quiz needs the quiz passed). The API answers 403 `lesson_locked` with the lesson to finish first. A learner with progress on a later lesson keeps access to what they reached. Courses outside a path keep free order and the older 409 `prerequisite_not_met`.
