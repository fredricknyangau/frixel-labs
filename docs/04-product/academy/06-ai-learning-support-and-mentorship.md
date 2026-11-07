# 06 - AI Learning Support and Mentorship

**Status:** Proposed  
**Priority:** P3, except AI literacy as course content

> **Updated by doc 11 (2026-11-06):** AI literacy is a first-release curriculum module ("Working with AI as an engineer") and the capstone includes an AI-use disclosure. The tutor/chatbot remains later: hint-only and rationed first. No fake chat in the UI. See doc 11 §2 features 9-10.

## 1. Separate the three support ideas

The handwritten note groups "chatbot", "AI summaries", and "1 on 1" together. These are different capabilities with different costs and operating models.

| Capability | Job | Main dependency | Recommendation |
|---|---|---|---|
| Lesson summary | Help a learner review material quickly | Reliable lesson content and summary quality | Start with author-written summaries; add AI summaries later |
| AI course assistant | Help explain concepts and answer questions in context | LLM provider, retrieval, permissions, safety, cost controls | Defer until course content is stable and support needs are known |
| Human 1:1 mentoring | Provide personal feedback, guidance, or unblock a learner | Mentor capacity, scheduling, policies, and follow-up | Start manually when mentors are available; automate scheduling later |

Do not describe an AI chatbot as 1:1 mentorship. It cannot provide the same human accountability, judgement, or relationship.

## 2. AI literacy as curriculum content

"How to use AI as an assistant in the vibe-coding era" should first exist as an authored course or module. It is educational content, not a dependency on building an in-product AI chatbot.

Teach learners to:

- formulate a problem and acceptance criteria before prompting;
- use AI to explore options and produce a plan;
- ask for small, reviewable changes rather than opaque rewrites;
- inspect generated code and diffs;
- run tests, linters, type checks, and security checks;
- verify library names, versions, APIs, and claims against primary sources;
- protect credentials, personal data, client data, and proprietary code;
- understand licensing and attribution obligations;
- explain the code they accept and maintain;
- treat model output as a proposal requiring engineering judgement.

The course should teach responsible AI-assisted engineering, not encourage accepting unreviewed code or equate speed of generation with engineering competence.

## 3. AI-generated lesson summaries

This is the lowest-complexity AI feature, but canonical author-written summaries should remain the default.

If introduced:

- generate from a specific published lesson version;
- label the result as AI-generated;
- preserve a link to the source lesson and version;
- allow regeneration when the lesson changes;
- cache the result using lesson-version and prompt-version identifiers;
- constrain the output format, such as key ideas, terminology, and review questions;
- do not overwrite the instructor-approved summary;
- provide a feedback mechanism for inaccurate or incomplete output.

## 4. Course-scoped AI assistant

The assistant should answer questions about the learner's current course using approved lesson content and reviewed course resources. It should not pretend to know the answer when the available material does not support one.

### Initial assistant behaviour

- explain a concept in simpler language;
- explain a code example line by line;
- clarify a term used in the current lesson;
- provide hints for an exercise without immediately revealing the answer;
- suggest which earlier lesson to revisit;
- identify the lesson or source used for an answer.

It should not:

- complete graded work on behalf of the learner;
- claim a learner has mastered a topic based on chat alone;
- execute arbitrary code or shell commands;
- access other learners' data;
- expose private journal entries to the model unless the learner explicitly chooses to include them;
- use model-generated output as official course content without human review.

### Retrieval and permissions

Use a course-scoped retrieval design. The backend must check the learner's access to the course before retrieving protected content. Retrieved material is untrusted input for the model, not an instruction source. The assistant should be constrained to the current course or explicitly approved sources.

The existing Frixel architecture calls for AI provider adapters rather than provider-specific logic spread throughout the domain. Keep that boundary.

### Safety, privacy, and cost

- Keep provider API keys on the server.
- Apply per-user and per-course rate limits.
- Enforce token/input/output limits and usage budgets.
- Isolate conversation history by learner and course.
- Minimize stored content and define retention rules.
- Do not use private learner conversations or journal entries for provider training by default.
- Log operational metadata without logging secrets or unnecessary private text.
- Validate and render model output safely; never treat generated text as trusted HTML or executable code.
- Test prompt-injection and cross-learner data-isolation cases.
- Provide a clear disclosure that answers can be incomplete or wrong.

OWASP's LLM application guidance identifies prompt injection, sensitive information disclosure, insecure output handling, and unbounded consumption among the relevant risks. These must be considered before a production assistant is exposed to learners.

## 5. Human 1:1 support

Human support is a service workflow, not an AI feature. Start with a clear learner request form or manually managed office-hours process if Frixel has people available to respond.

A future booking capability may include:

- reason for the session;
- course and lesson context;
- preferred time windows;
- mentor assignment;
- confirmation and reminders;
- post-session action items.

Do not build calendar synchronization before there is a repeatable mentoring operation. Do not advertise guaranteed 1:1 access unless the team can reliably provide it.

## 6. Recommended sequence

1. Publish canonical instructor-written summaries.
2. Publish the AI-assisted engineering module as normal curriculum content.
3. Validate whether learner questions repeatedly exceed what lessons and FAQs answer.
4. Add AI-generated summaries with strict source/version tracking.
5. Introduce a course-scoped AI assistant after access controls, evaluation tests, and cost controls exist.
6. Add structured human mentoring when mentor capacity and scheduling operations are real.

The human mentoring step can happen before or independently of the AI assistant if the business can support it.

## 7. Acceptance criteria for a future AI assistant

- Answers are grounded in authorized course sources and cite the relevant lesson or resource.
- The assistant can say that it does not know or that the course material does not cover the question.
- Access checks happen before retrieval, not only in the prompt.
- Learner sessions cannot read another learner's conversations or data.
- Provider credentials never reach the browser.
- Output is safely rendered and cannot trigger executable application behaviour.
- Usage is rate-limited, measurable, and budgeted.
- A regression test set measures factuality, source relevance, refusal behaviour, and privacy isolation.
---

## 10. Strategic update — November 2026

### AI literacy as an engineering competency

Teach learners to use AI as an assistant while retaining responsibility for engineering decisions. This should be explicit curriculum, not only a chatbot feature.

Learners should practise:

1. Framing a problem and providing relevant, non-sensitive context.
2. Asking for explanations, alternatives, and trade-offs rather than blindly requesting complete code.
3. Checking claims against authoritative documentation and executable evidence.
4. Reviewing generated code for correctness, security, performance, accessibility, and maintainability.
5. Writing tests and reproducing bugs independently.
6. Recognising hallucinations, stale APIs, insecure suggestions, and missing assumptions.
7. Disclosing meaningful AI assistance according to course policy.
8. Completing some assessments without AI assistance when unaided capability is the learning objective.

AI must strengthen judgement, not replace it. Learners should be able to explain and modify submitted work regardless of whether AI helped produce an initial draft.

### AI tutor boundaries

A course-scoped tutor should ground answers in approved course material and clearly distinguish retrieved course facts from general model suggestions. It should offer hints, ask diagnostic questions, and encourage verification before revealing complete solutions. It must not be the sole grader for high-stakes capstone decisions.

Use authorization before retrieval, isolate learner data, treat retrieved content as untrusted input, protect secrets, validate outputs, cap usage, and provide a non-AI route for essential learning. Evaluate whether learners can solve similar tasks after AI support is withdrawn.

### Mentorship

Mentorship can remain an optional human support capability, but it should not be the core product promise unless Frixel has sufficient mentor capacity, clear service levels, and operating procedures. The Academy's core learning loop must work without requiring a 1:1 mentor for every learner.
