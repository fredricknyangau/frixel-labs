# 08 - Feasibility and Research Notes

**Research date:** 2026-11-04  
**Purpose:** Validate the feature ideas and record technical constraints that affect sequencing.

## 1. Feasibility summary

| Original idea | Feasibility | Recommended implementation | Priority |
|---|---|---|---|
| Read aloud | High | Browser `SpeechSynthesis` first; hosted TTS only if quality/consistency demands it | P1 |
| Assessment at the end of each lesson | High | Instructor-authored formative questions; deterministic scoring for objective types | P1 |
| Summary of each lesson | High | Author-written canonical summary first; optional AI summary later | P1 / P3 for AI |
| Pomodoro feature | High | Client timer calculated from persisted timestamps; optional session persistence | P2 |
| Roadmap inspired by roadmap.sh | High | Frixel-authored path with nodes, prerequisites, progress, and list alternative | P1 |
| Choose a learning method | High | Let learners trial evidence-informed study techniques and reflect | P2 |
| Handwritten learning content UI | High | Semantic HTML with notebook-inspired styling and drawn annotations | P1 |
| New-to-tech introduction and machine setup | High | OS-specific, versioned, verified installation guides | P1 for relevant courses |
| Teach AI as a coding assistant | High | Authored AI literacy curriculum module | Curriculum content can be P1/P2 |
| Chatbot / AI summaries | High technically; higher product/security cost | Separate AI summary and course-scoped tutor capabilities | P3 |
| Human 1:1 | Operationally feasible if mentors exist | Begin with a manual request/office-hours process | Later / P3 |
| Plan → Pomodoro → test → quiz → journal | High | Optional guided learning session | P2 |

## 2. Browser speech synthesis

The Web Speech API exposes `SpeechSynthesis`, which can retrieve voices available on the current device and control speech. MDN marks the interface as widely available, but the voices are device-provided, so the Academy cannot promise the same voice selection or quality on every device.

The voice list can change after page load; implement the `voiceschanged` event. Keep text available independently of the audio controls. Treat word-level highlighting as a progressive enhancement, not a required feature.

References:

- https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/voiceschanged_event
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance

## 3. Timer behaviour in browsers

Browsers throttle timers in background tabs, and some mobile browsers can suspend or unload pages. A Pomodoro timer based on counting `setInterval()` ticks will drift or appear to pause.

Use timestamp-based calculation:

- persist the session's start time and expected end time;
- calculate remaining time from the current time;
- recalculate when the document becomes visible again;
- persist pause/resume state where the learner expects the session to survive navigation or refresh;
- make notifications optional.

References:

- https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#timeouts_in_inactive_tabs

## 4. Roadmap inspiration

roadmap.sh describes role-based and skill-based roadmaps, clickable topics/resources, and learner progress tracking. This supports the feasibility of a roadmap as a curriculum navigation surface. Frixel should adapt the product pattern, not duplicate roadmap.sh content or UI.

Reference:

- https://roadmap.sh/about/
- https://roadmap.sh/get-started

## 5. Study-technique evidence

A recent meta-analysis published on 29 October 2026 examined retrieval practice, distributed practice, and interleaved practice in authentic primary and secondary classrooms. It analysed 233 effect sizes from 53 studies involving 7,303 participants and found positive average effects. The authors also report moderators and boundary conditions; the results do not justify presenting one technique as universally optimal.

The study covers school classrooms, not specifically adult developer education. Use it as support for including retrieval, spacing, and interleaving in the instructional design, then evaluate Frixel's own outcomes with its learners.

Reference:

- https://link.springer.com/article/10.1007/s10648-026-10225-5

The proposal to avoid fixed learning-style labels is also informed by a major review which found insufficient evidence for matching instruction to declared learning styles:

- https://doi.org/10.1111/j.1539-6053.2009.01038.x

## 6. Accessibility

WCAG 2.2 requires keyboard accessibility for functionality and alternatives for applicable prerecorded audio-only content. The lesson reader should therefore keep text available, expose labelled playback controls, preserve keyboard operation, and avoid using colour as the sole signal for roadmap or assessment state.

Reference:

- https://www.w3.org/TR/WCAG22/

## 7. AI safety

A learner-facing assistant creates risks beyond ordinary search. OWASP's LLM application guidance includes prompt injection, sensitive information disclosure, insecure output handling, and unbounded consumption among the risks to consider.

At minimum, the backend must authorize access before retrieving course data, isolate learner sessions, treat retrieved documents as untrusted model context, validate rendered output, cap usage, and avoid unnecessary storage of private learner text.

Reference:

- https://owasp.org/www-project-top-10-for-large-language-model-applications/

## 8. Frixel-specific constraints and source reconciliation

This specification is based on the user's feature notes and the existing Frixel project material:

- The existing system-context architecture identifies Academy as a current platform capability and places it behind the Next.js experience and Frixel Platform API.
- The architecture overview describes a primary Next.js application, FastAPI API boundary, and PostgreSQL as the system of record, with domain ownership and explicit module boundaries.
- Frixel Brand Identity Guidelines v2 specify Inter and JetBrains Mono as the approved product/documentation pairing, restrict Source Serif 4 to selected pull-quotes, and require Brand Governance sign-off for a third typeface. The notebook treatment in this specification is intentionally designed around that constraint.
- The earlier Website Strategy blueprint contains useful Academy positioning, syllabus, course, and student-portal ideas. It also contains earlier CMS and future-product proposals. Those proposals are not treated as binding implementation decisions where they conflict with the current architecture direction.

Internal project documents to keep aligned:

- `docs/01-architecture/01-architecture-overview.md`
- `docs/01-architecture/02-system-context.md`
- `docs/01-architecture/06-backend-architecture.md`
- `docs/01-architecture/07-frontend-architecture.md`
- `docs/01-architecture/08-data-architecture.md`
- `Frixel_Brand_Identity_Guidelines_v2.docx`
- `Frixel Labs Website Strategy.docx`

## 9. Open decisions to make from implementation evidence

Do not settle these prematurely:

- Whether lesson content remains Git-managed or moves to a database-backed editor.
- Whether hosted TTS is worth the added cost and storage.
- Whether the Academy needs cohort-specific lesson availability.
- Whether assessment attempts require manual instructor review beyond short-answer questions.
- Whether AI-generated summaries materially improve learning over canonical summaries.
- Whether a course assistant is needed after better lesson explanations and search are in place.
- Whether human mentoring is a core paid service, an occasional office-hours benefit, or not offered.
---

## 10. Strategic update — November 2026

## 10. Competitive landscape and positioning research

**Research date:** 4 November 2026. Public pages are dynamic and may change. This is desk research, not a full market-size study or independent verification of provider outcomes.

### McTaba Labs

McTaba publicly describes itself as a Nairobi-based software-engineering programme built around the African Stack, including M-Pesa, USSD, and WhatsApp. Its public offer includes a mentor-led marathon/bootcamp and self-paced Academy courses. Its course pages describe project-based programmes, production-oriented applications, deployment, security, and maintenance. McTaba is therefore a direct reference and competitor, not a provider Frixel can differentiate from merely by claiming African relevance, projects, deployment, or AI-assisted learning.

Sources:
- https://www.mctaba.com/learn/about
- https://www.mctaba.com/courses
- https://academy.mctaba.com/courses
- https://www.mctaba.com/

### Other relevant providers

| Provider | Publicly visible strengths | Implication for Frixel |
|---|---|---|
| Moringa School | Software-engineering bootcamp, Python/JavaScript, deployment, AI tool use, structured delivery | Projects, deployment and AI literacy are not unique claims. |
| Zindua School | Project-based software engineering, mentorship, weekly work and capstone, cloud and AI-assisted development | Capstones, mentorship and practical work are already offered locally. |
| ALX Africa | Structured software-engineering programmes, project/sprint expectations and peer/mentor support (programme details vary by cohort) | Do not assume Frixel owns rigorous self-directed engineering practice. |
| The Odin Project | Open curriculum, substantial lessons, multiple projects, portfolio work, community contributions | Free structured curriculum plus projects is an established model. |
| freeCodeCamp | Free curriculum, challenges, projects and certifications | Quizzes, exercises and certificates are not sufficient differentiation. |
| Codecademy | Skill/career paths containing lessons, quizzes, videos and projects | Learning paths and milestone-based projects are common. |
| roadmap.sh | Community-curated role and skill roadmaps, resources and progress tracking | A visual roadmap alone is not defensible differentiation. |

Sources:
- https://moringaschool.com/courses/software-engineering-full-stack-web-development/
- https://zinduaschool.com/programs/software-engineering/
- https://tech.alxafrica.com/software-engineering-programme-plus-nairobi
- https://github.com/TheOdinProject/curriculum
- https://www.freecodecamp.org/learn/
- https://help.codecademy.com/hc/en-us/articles/360022552694-What-is-a-Career-Path
- https://roadmap.sh/about/

Provider descriptions are based on their public materials. Do not treat self-reported learner counts, ratings, employment outcomes, or marketing claims as independently verified facts. Public pages also do not establish what competitors do not offer; absence from a page is not evidence of absence from the product.

### Frixel's proposed distinction

Frixel should aim to be a **practical engineering learning environment** focused on independent engineering competence. The proposed distinction is the integrated journey from concept understanding to retrieval, practice, reasoning, project application, SDLC delivery, deployment, and maintenance, with assessment of the learner's ability to explain and adapt the work.

This is a difference in product emphasis and integration, not proof that competitors lack technical depth or engineering outcomes. McTaba and other local providers already publicly describe production-oriented projects, deployment, mentorship, and technical curricula.

### Market-gap hypothesis

The opportunity is not a demonstrated absence of technical content. It is the hypothesis that some learners need a more connected system for moving from fragmented learning and tutorial-following to independently solving unfamiliar engineering problems and delivering a product through its lifecycle.

This hypothesis remains unvalidated. Interview 15–20 self-taught and early-career developers. Ask for concrete recent examples: what they tried to build, where they got stuck, how they debugged, how they judged whether they understood a concept, what they did with AI-generated code, and what happened after deployment. Do not ask only whether they like proposed features.

## 11. Additional educational evidence

### Retrieval, spacing, and interleaving

A 2026 meta-analysis examined 233 effect sizes from 53 studies involving 7,303 participants in authentic primary and secondary school classrooms. It reported average positive effects for testing/retrieval (g=0.37), spacing (g=0.20), and interleaving (g=0.40), with important moderators and boundary conditions. This evidence supports considering these techniques, but the population was school learners, not specifically adult software-engineering learners. Frixel must measure its own outcomes.

Source: https://link.springer.com/article/10.1007/s10648-026-10225-5

### AI in programming education

A September 2026 systematic review synthesised 76 empirical studies of learner-facing AI in programming education. It reports potential value when AI is integrated with personalised pathways, learner-facing assessment, adaptive scaffolding, and timely process-oriented feedback. It also identifies inaccurate outputs, overreliance, academic-integrity uncertainty, unequal access, and learners' ability to verify generated solutions as implementation challenges. The review recommends treating AI as a complement to pedagogy, human judgement, peer interaction, and learner agency.

Source: https://www.sciencedirect.com/science/article/pii/S2405844026008765

A further 2026 systematic review of generative AI in computing education examines learning outcomes, over-reliance, assessment integrity, and pedagogical adaptation across 72 primary studies. It reinforces the need to design assessments that measure learner reasoning and to evaluate what learners can do independently of AI support.

Source: https://doi.org/10.1016/j.caeai.2026.100677

### Learning-style claims

Do not classify learners into fixed visual/auditory/kinesthetic learning styles or claim that matching content to such labels improves outcomes. Offer flexible study techniques and let learners evaluate what helps them for a particular task.

Source: https://doi.org/10.1111/j.1539-6053.2009.01038.x

## 12. Validation and measurement plan

Run a small discovery and pilot before expanding the feature set:

1. Interview 15–20 target learners using recent behavioural examples.
2. Prototype one complete lesson-to-practice-to-reflection loop.
3. Pilot one capstone with a small cohort.
4. Record baseline and end-of-module performance on comparable tasks.
5. Include a delayed recall or transfer task.
6. Assess whether learners can explain and modify their own capstone work.
7. Track deployment and post-release maintenance evidence.
8. Review accessibility, device constraints, data costs, and affordability for Kenyan learners.

Do not claim improved learning solely from engagement, lesson completion, learner satisfaction, or number of features used.

## 13. Open research decisions

- Which initial learner segment has the strongest unmet need and willingness to pay?
- Which capstone scope is feasible for the first course and available reviewer capacity?
- Which assessments need restricted paste behaviour, and what accommodations are required?
- Which tools should be prescribed for reproducibility versus presented as alternatives?
- What level of human review is affordable and pedagogically useful?
- Does the integrated learning loop improve delayed retention and transfer compared with content plus quizzes alone?
