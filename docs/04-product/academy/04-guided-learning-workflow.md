# 04 - Guided Learning Workflow

**Status:** Proposed  
**Priority:** ~~P2~~ P1 (first release)

> **Updated by doc 11 (2026-11-06):** this workflow (plan, method trial, focus timer, quiz, journal, spaced review) moved into the first release as the core study session. Every step stays optional. Timer state is server-authoritative (timestamps). See doc 11 §2 features 4, 6, 11.

## 1. Purpose

The guided workflow helps learners turn a course into deliberate study sessions. It combines a small amount of planning, a focus timer, practice, and reflection.

It should guide rather than police the learner. A learner must still be able to open a lesson and study without completing every workflow step.

## 2. Recommended session flow

```text
PLAN
  Write one thing you want to understand or complete.
        ↓
CHOOSE
  Pick a study technique appropriate to the task.
        ↓
FOCUS
  Study or practise for a chosen time block.
        ↓
TEST
  Attempt a question, exercise, or explanation from memory.
        ↓
REVIEW
  Read feedback and identify gaps.
        ↓
JOURNAL
  Record what changed, what remains unclear, and the next step.
```

This is the intended learning loop. It is not a mandatory wizard that blocks navigation.

## 3. Study techniques, not fixed learning styles

The handwritten note says "pick a learning method that suits you" and suggests choosing a method, trying it, collecting feedback, and deciding whether to keep it.

Implement that as an experiment with study techniques, not as a diagnostic test that assigns learners to permanent categories such as visual, auditory, or kinaesthetic. A major review of learning-styles research found insufficient evidence for matching instruction to declared learning styles.

Offer a concise, course-relevant technique list:

| Technique | Useful when | Learner action |
|---|---|---|
| Active recall | Checking whether a concept can be remembered without prompts | Close the notes and explain or answer from memory |
| Spaced practice | Revisiting material across multiple sessions | Schedule a review later rather than repeating immediately only |
| Worked examples | Learning an unfamiliar process | Trace a complete example, then solve a similar one |
| Practice problems | Building procedural fluency | Solve a task and compare the result with criteria |
| Interleaving | Distinguishing between related problem types | Alternate related tasks after initial understanding |
| Explain-back | Checking conceptual understanding | Explain the idea in plain language or teach it to someone |
| Project-based practice | Integrating multiple skills | Build a small deliverable with explicit acceptance criteria |

Do not imply that one technique is universally best. The learner may choose a technique, try it over several sessions, and review quiz performance, task completion, confidence, and personal usefulness.

## 4. Preference and feedback model

A learner may save a preferred technique for a particular goal or course. Preferences must remain editable and should not be treated as a permanent learner trait.

A simple review prompt after several sessions can ask:

- Did the technique help you make progress?
- Could you explain or apply the idea afterwards?
- What would you change next time?

Do not infer a learning style from browsing behaviour or assessment scores. Do not automatically change lesson format based on a hidden profile.

## 5. Pomodoro-style focus timer

The timer is a learner-controlled utility, not a lesson requirement.

### First implementation

- Start with a default 25-minute focus period and 5-minute break, but allow configuration.
- Include start, pause, resume, skip, and reset.
- Let the learner choose a longer break after a configurable number of completed focus sessions.
- Associate a session with an optional course, lesson, and learner goal.
- Ask before saving a session as completed if the learner manually stops early.
- Show a compact timer while the learner navigates within the Academy.

The 25/5 default is a familiar convention, not a scientifically established optimum for every learner or task.

### Timer correctness

Do not depend on `setInterval()` or `setTimeout()` firing at exact intervals. Browsers throttle timers in hidden tabs, and mobile browsers may suspend pages. Store a session start time and expected end time, calculate remaining time from timestamps, and recalculate when the page becomes visible again. The countdown display is a projection of time state, not the source of truth.

Notifications and sounds should be optional and permission-based. The timer must not require a browser notification permission to function.

### Session record

Persist completed focus sessions and explicit pause/resume events only where useful. Avoid recording every second. Do not penalize learners for stopping a timer.

## 6. Learning journal

The journal should be a private reflection tool. A simple entry can include:

- what I intended to learn;
- what I worked on;
- what I can now explain or do;
- what is still unclear;
- the next action or review date.

Entries should be editable and deletable by the learner. Do not expose private journal entries to other students. Mentor access should be opt-in and explicit, not assumed by Academy staff.

Do not add social sharing, public streaks, or AI analysis of journal entries in the initial implementation.

## 7. Session planning

The learner should be able to prepare a session before opening a lesson. Keep the plan lightweight: a goal, target duration, optional technique, and optional lesson/task association.

A learner can start without a plan, abandon a plan, or change it. A plan is an aid, not an additional assessment.

## 8. Acceptance criteria

- A learner can begin a lesson without creating a plan.
- A learner can choose and change a study technique.
- Focus time remains correct after tab hiding, refresh, or route navigation within reasonable browser constraints.
- A completed focus session can be associated with an optional learning goal.
- Journal entries are private and learner-controlled.
- The workflow ends with a useful next step rather than a forced streak or score.
---

## 10. Strategic update — November 2026

### Evidence-informed learning methods

Offer learners a small set of techniques they can try and evaluate, rather than assigning permanent “visual”, “auditory”, or other learning-style identities. Suitable techniques include:

- **Retrieval practice:** recall a concept before looking at notes.
- **Spaced practice:** revisit material over time rather than relying only on one session.
- **Interleaving:** mix related problem types when the learner has enough foundation to distinguish them.
- **Worked examples:** study a fully explained solution before attempting a similar problem.
- **Self-explanation:** explain why a solution works and what assumptions it relies on.
- **Deliberate practice:** work on a specific weakness with feedback and a clear success criterion.
- **Project-based practice:** apply several capabilities to a coherent product.

Evidence supports these methods in some contexts, but effectiveness depends on learner, subject, task, feedback, and timing. The cited 2026 meta-analysis concerns authentic primary and secondary school classrooms, not specifically adult software-engineering learners. Treat it as supporting background, not proof of outcomes for Frixel.

### Unified learner workflow

The learner's study session can follow:

```text
Write what I need to learn
    → Set a realistic session goal
    → Select a study technique
    → Focus session (optional Pomodoro-style timer)
    → Study and annotate
    → Retrieve or explain without looking
    → Practise / quiz
    → Apply to a project milestone when relevant
    → Journal what worked and what remains unclear
    → Schedule a review
```

The Pomodoro feature is a focus aid, not a learning outcome. Persist start/end timestamps and derive remaining time from timestamps; do not rely on decrementing browser timers as the authoritative clock because tabs can be suspended or throttled.

### Learning-method experimentation

Let learners try a technique for a limited period, record a simple reflection, and decide whether to keep using it. Do not infer fixed learner types or permanently label learners based on a short preference questionnaire. Recommendations should be adjustable and explainable.
