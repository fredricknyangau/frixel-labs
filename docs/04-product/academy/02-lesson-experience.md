# 02 - Lesson Experience

**Status:** Proposed  
**Priority:** P1

> **Updated by doc 11 (2026-11-06):** the handwriting fonts are **approved** for the Academy: Kalam for lesson body text, Caveat for titles, margin notes and the journal; Inter and JetBrains Mono remain for UI, Plain reading and code. The brand-constraint paragraphs below are superseded; see doc 11 §4 and `.claude/rules/frontend.md`.

## 1. Purpose

The lesson reader is the Academy's central learning surface. It should combine clear technical explanations with a notebook-inspired presentation without sacrificing semantic HTML, readability, accessibility, or Frixel's visual identity.

## 2. Lesson structure

A standard lesson should support these sections. Not every lesson must use every section, but authors should follow a consistent rhythm.

1. **Lesson header:** title, course/module context, estimated time, and progress.
2. **What you will learn:** two to five measurable outcomes.
3. **Prerequisites:** previous concepts, tools, or setup guides.
4. **Core explanation:** short sections, diagrams, examples, and definitions.
5. **Worked example:** a complete example showing how the concept is applied.
6. **Try it:** a short practice task or reflection prompt.
7. **Key takeaways:** instructor-authored summary.
8. **Check your understanding:** lesson assessment.
9. **Next step:** next lesson, review suggestion, or project task.

A learner should not have to scroll to the top to find the course navigation or lose their place when moving between lessons.

## 3. Notebook-inspired visual treatment

The handwritten idea should be implemented as a **reading presentation**, not as an image of a page that contains the entire lesson.

### Recommended treatment

- Calm notebook-like reading surface within the existing Frixel application shell.
- Subtle ruled-paper or grid treatment, used sparingly.
- Margin notes, drawn underlines, callout brackets, arrows, and small sketched diagrams as decorative or explanatory elements.
- Visually distinct blocks for definitions, warnings, worked examples, tips, and checkpoints.
- Short handwritten-style accents only where they improve the sense of personal notes; all essential wording remains real selectable text.
- Code, terminal output, SQL, and configuration remain in a high-contrast technical code surface using the established monospace typography.
- A standard reading mode should remain available for learners who prefer a plain interface.

### Brand constraint

Frixel Brand Identity Guidelines v2 specify Inter for display/body text and JetBrains Mono for code/data. Source Serif 4 is restricted to selected pull-quotes, and a third typeface requires Brand Governance sign-off. (Superseded 2026-11-06: Kalam and Caveat are approved Academy-only fonts; Plain reading keeps Inter available.)

The initial implementation should create the handwritten character through layout, spacing, rules, annotation shapes, and custom SVG linework. If a script font is later proposed for tiny decorative labels, treat it as a scoped brand exception requiring explicit approval. Never render essential educational text only as a bitmap or SVG path.

### Content semantics

The renderer must preserve:

- real headings and heading hierarchy;
- paragraphs, lists, tables, and links;
- code blocks and inline code;
- image alt text and diagram descriptions;
- callouts with meaningful labels;
- keyboard-accessible interactive examples.

Do not place the entire lesson into a canvas, image, or PDF-style viewer. That would weaken search, selection, accessibility, responsive behaviour, and code copying.

## 4. Lesson summary

Separate two concepts:

- **Canonical summary:** written and reviewed by the course author. This is the default summary and is part of the published lesson.
- **AI-generated summary:** optional learner aid generated from a published lesson version. It must be labelled as AI-generated and must not replace or silently overwrite the canonical summary.

For the first release, implement canonical summaries only. This gives learners a dependable recap without introducing model cost or hallucination risk.

## 5. Read-aloud

### Recommended first implementation

Use the browser Web Speech API's `SpeechSynthesis` capability when available. It can retrieve voices exposed by the device and control speech playback. Voice lists may change after initial load, so the client should handle the `voiceschanged` event and refresh available voice choices.

Provide:

- read current section / read lesson;
- play, pause, resume, and stop;
- selected available voice where supported;
- speech-rate control within a sensible range;
- visible indication that speech is active;
- graceful fallback when speech synthesis is unavailable.

Do not assume every learner has the same voices or the same speech quality. Browser/device voice selection varies. The first release should not require a hosted TTS service or generate and store audio files.

Word-by-word highlighting may be explored later, but it must not be a correctness requirement. Speech boundary events can vary by implementation and should not control lesson progress or assessment state.

### Accessibility requirements

- All playback controls must be keyboard accessible.
- Playback status must be communicated without repeatedly announcing the entire lesson to screen readers.
- Reading text remains available while audio is playing.
- Audio must never start unexpectedly.
- The learner can stop speech immediately.
- If pre-recorded audio is introduced later, provide an equivalent text alternative and meet the applicable WCAG time-based-media requirements.

## 6. Progress behaviour

- Save progress at meaningful checkpoints, not every keystroke.
- A lesson can be opened without being marked complete.
- Completion rules should be explicit, such as viewing/confirming the lesson and completing the required assessment where configured.
- A learner can revisit a completed lesson without losing the historical completion event.
- Progress should be recoverable after refresh or sign-in on another device.

## 7. Responsive behaviour

- The reading column should remain comfortable on wide screens and mobile.
- Roadmap/course navigation may collapse into a drawer or compact outline on smaller screens.
- Code blocks must allow horizontal scrolling without causing the whole page to overflow.
- Touch targets and text zoom must remain usable.
- Avoid motion that interferes with reading; respect `prefers-reduced-motion`.

## 8. Acceptance criteria

- Lesson content is semantic, selectable, and responsive.
- Notebook styling does not reduce text contrast or obscure code.
- The learner can switch to a plain reading presentation.
- A lesson includes visible outcomes, content, summary, and next action.
- Read-aloud works where the browser exposes speech synthesis and degrades without breaking the lesson where it does not.
- Audio state does not determine progress or quiz scoring.
- Keyboard-only learners can use every reader control.
---

## 10. Strategic update — November 2026

### Notebook-inspired reader: visual direction and constraints

The lesson reader may borrow the familiarity of well-organised engineering notes: paper-like surfaces, margin notes, diagrams, callouts, short summaries, annotations, and visible worked examples. The experience should feel authored and useful, not like a decorative imitation of handwritten social-media posts.

**Brand constraint:** Frixel Brand Identity Guidelines v2 approve Inter for display/body and JetBrains Mono for code/data. They do not approve a third product typeface without Brand Governance sign-off. Therefore:

- retain Inter and JetBrains Mono;
- create the notebook character through layout, spacing, paper surfaces, ruled separators, diagrams, labels, and annotation components;
- (superseded by doc 11) Kalam and Caveat are approved for the Academy only, with Plain reading as the saved opt-out;
- preserve readable contrast, text zoom, keyboard access, and responsive layouts.

### Lesson-to-project connection

Where a lesson supports a capstone milestone, show a contextual project link such as “Apply this to your database design milestone.” Keep the lesson independently understandable. A learner must still be able to practise a concept without having to build their entire capstone at that moment.

### Lesson learning sequence

A lesson may use this structure where appropriate:

1. Learning objective and prerequisite check.
2. Short conceptual explanation.
3. Worked example with reasoning made explicit.
4. Diagram or annotated code where useful.
5. Retrieval prompt before revealing the explanation.
6. Practice task or scenario.
7. Summary and key takeaways.
8. Suggested review or project application.

Do not force every lesson to use all eight sections. Structure should serve the learning outcome.
