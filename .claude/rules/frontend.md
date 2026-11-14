---
paths:
  - "apps/web/**/*.{ts,tsx,js,jsx,css,scss}"
---

# Frontend implementation rules

- Read the installed Next.js documentation in `node_modules/next/dist/docs/` for the APIs being changed. Respect the generated guidance in `apps/web/AGENTS.md`.
- Follow existing App Router, TypeScript, CSS, and component patterns.
- Keep server/client component boundaries deliberate. Do not add `use client` without a browser interaction or client-only requirement.
- Avoid unnecessary dependencies, state libraries, component libraries, and abstraction layers.
- Preserve accessibility: semantic HTML, keyboard operation, visible focus, labels, contrast, reduced motion, and responsive layouts.
- Use approved Inter and JetBrains Mono typography and existing design tokens. Do not introduce another typeface or invent brand tokens. The only exceptions are Instrument Serif and, for the Academy only, Kalam and Caveat, recorded below.
- Verify using scripts declared in `apps/web/package.json`; do not assume root scripts exist.

## Recorded exception: Instrument Serif (display accent)

Exceptions to documented rules must be explicit (`docs/01-architecture/03-architecture-principles.md`, Principle 38).

- **Rule:** The Academy docs (`docs/04-product/academy/02-lesson-experience.md`, `08-feasibility-and-research.md`) cite Frixel Brand Identity Guidelines v2: Inter for display/body, JetBrains Mono for code/data, Source Serif 4 restricted to selected pull-quotes, and any third typeface requires Brand Governance sign-off.
- **Exception:** Instrument Serif (`next/font/google`, variable `--font-instrument-serif`, token `--font-serif`) is used as a display accent only: the italic second line of homepage headings. Never for body text, UI controls, or code.
- **Approval:** Fred (maintainer), 2026-11-06.
- **Reason:** The sans/serif contrast in headlines is the page's core typographic move.
- **Risk:** (1) It is not the documented serif (Source Serif 4) and is used in headings rather than pull-quotes, so it may conflict with the brand guidelines. (2) One more font file to load. (3) The guidelines document is not in the repository, so its exact wording could not be checked.
- **Mitigation:** Single weight (400) with normal and italic only; `display: swap`; confined to the `font-serif` utility on one line per heading; Georgia fallback. The exception is limited to this use.
- **Review trigger:** Brand Identity Guidelines v2 (or its successor) is added to `docs/05-design/`, Brand Governance rules on the font, or the font is used outside heading accents. At that point either switch to Source Serif 4 or formalise the exception in the brand guidelines.

## Recorded dependency: framer-motion

- **Approved:** `framer-motion@12`, by Fred, 2026-11-06.
- **Why:** Scroll-linked parallax (`useScroll`/`useTransform`), the animated delivery-event trace list (no `AnimatePresence`: rows have no exit animation and the list is a fixed-height, overflow-hidden box capped at 4 rows), and in-view bar/log entrances in the engineering section.
- **Cost control:** Loaded through `LazyMotion` with the `domAnimation` feature set and the `m` component (strict mode), so unused features are not shipped. `MotionConfig reducedMotion="user"` is set in `components/shared/motion/motion-provider.tsx`.
- **Not used for:** page-load and scroll reveals, or the headline word-by-word entrance. Those are CSS (`.enter`, `.reveal` in `globals.css`) so they work without JavaScript, stay server-rendered, and can be switched off cheaply on small screens and under reduced motion.

## Homepage structure conventions

- Sections and copy live in `src/features/home/` (`content.ts` holds all visible strings). Copy must be traceable to `/docs`; if a fact is not in the docs it does not go on the site.
- Navigation, footer links, metadata and the single call-to-action target (`siteConfig.contactHref`) live in `src/config/site.ts`.
- Generic motion helpers live in `src/components/shared/motion/`. Generic primitives (`Button`, `Section`, `Container`, `Badge`, `Glass`) live in `src/components/ui/`; `ui` and `layout` must not import from `features`.
- Responsive baseline: mobile-first, no horizontal scroll from 320px up, body copy at least 16px on phones, interactive targets at least 44px, safe-area insets respected, expensive effects (backdrop blur, animated light lines) limited to `lg` and up on hover-capable devices.

## Recorded exception: Kalam and Caveat (Academy handwriting fonts)

- **Exception:** Kalam (400, 700) and Caveat (500, 700), loaded with `next/font/google`, Latin subset, `display: swap`, in the Academy layout only. Kalam is the lesson body text and quiz question text; Caveat is titles, margin notes, sticky notes and the journal. Inter stays for UI chrome and for "Plain reading"; JetBrains Mono stays for code and commands. Never loaded under the marketing site `(site)` group.
- **Approved:** Fred, 2026-11-06 (`docs/04-product/academy/11-research-and-positioning.md` §2 feature 7, §4).
- **Reason:** the notebook study-session concept Fred approved; handwriting makes the Academy feel like personal engineering notes.
- **Risk:** slanted/italic-style fonts slow some dyslexic readers (Rello & Baeza-Yates 2013), and decorative fonts do not improve memory (Geller & Peterson 2021).
- **Mitigation:** "Plain reading" (Inter, no paper texture) is offered at onboarding and as a `role="switch"` at the top of every lesson, and is saved per account. All essential text is real, selectable text. Contrast for Kalam on cream and graph themes is measured with a tool.
- **Review trigger:** Plain reading adoption above 40% of pilot learners, any report of readability problems, or a Brand Identity Guidelines update.

## Academy visual language: "the engineering notebook"

Applies to `apps/web` Academy routes (marketing pages and `/learn`). Same tokens, accent `#C6F115`, canvas `#000`, Inter + JetBrains Mono as the rest of Frixel. Source: `docs/04-product/academy/02-lesson-experience.md` §3, §10.

- **Surfaces:** `NotebookPanel` (`grid` = graph paper, `ruled` = ruled page with an accent margin line, `plain`). CSS only (`.nb-grid`, `.nb-ruled` in `globals.css`), very low contrast; never put a grid behind code. Plain reading mode removes them.
- **Marks:** `Highlight` (lime highlighter), `HandUnderline`, `Bracket`, `StepArrow`, `CircledNumber` in `components/notebook/marks.tsx`. SVG/CSS only, no images. Marks are decorative (`aria-hidden`); meaning is always real text beside them.
- **Components, built once, reused:** `NotebookPanel`, `MarginNote`, `BracketCallout`, `StateBadge` (icon + text + colour, never colour alone), `ProgressRing` (always renders its value as text), `LessonToolbar` (sticky). Import from `@/components/notebook`.
- **Margin column:** lesson `:::margin` notes sit in a right-hand column from 1280px (`.has-margin`) and inline below that.
- **Typography:** Instrument Serif only on Academy MARKETING heading accents (e.g. the landing hero line). Never under `/learn`, `/login`, `/invite`. Kalam/Caveat per the recorded exception above (superseding docs 02 §3 on this point).
- **Motion:** the existing CSS blur-reveal, sparingly, on marketing pages only. In the reader, none beyond state transitions (ring, toggle). Everything respects `prefers-reduced-motion`.
- **Icons:** No emoji or Unicode glyphs as icons. Use `components/ui/icons.tsx` (SVG, `currentColor`, `aria-hidden`); the meaning always sits in real text beside the icon. Callout icons in lesson HTML are CSS masks in `globals.css`. A unit test (`features/learn/no-glyph-icons.test.ts`) enforces this under `app/(academy)`, `features/learn` and `features/study`.
- **Highlighter:** one rule. The pastel cycle (blue, yellow, pink, green, lilac) is for lesson section headings only; the lime `.hl` is for journal labels. Never lime text on paper.
- **Controls (Academy learner app):** one primary button (`components/ui/button.tsx`, `shape="md"`: lime, `rounded-md`, on dark and paper alike), one outline button (`variant="outline"`, `surface="paper"` on paper), one chip (`features/study/chip.tsx`: selected is lime on dark, ink on paper) and one status badge (`StateBadge`: uppercase mono, 11px, icon + text). `Button` defaults to the pill shape for the company site; learner code passes `shape="md"`.
- **Tokens, not hex:** learner code uses tokens (`text-accent`, `bg-surface-0`, `text-error-text`, `var(--ink)`); raw hex lives only in `globals.css`. Grey text: `text-text-secondary` for secondary body text, `fx-subtle` for labels and meta. Mono labels use `.fx-mono-label` (11px, 0.08em). Nothing below 11px. `no-raw-style.test.ts` enforces the hex and size rules.
- **Reader rules:** ~70ch line length; code blocks scroll inside themselves; no `aria-live` except for status changes (quiz result, read-aloud state, progress save); retrieval prompts use native `<details>`; every control is at least 44px.
- **Content/HTML:** lesson HTML is produced at publish time with `html:false` (ADR-0013). Do not add author-controlled attributes to new containers.
