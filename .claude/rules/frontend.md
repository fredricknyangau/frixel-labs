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

## Recorded exception: NotebookPage opening animation

- **Exception:** on first mount, a `NotebookPage` swings open from its spine: `perspective(1600px) rotateY(-75deg)` to `0`, opacity 0.6 to 1, a soft shadow that settles, about 550ms ease-out (`.np-stage`, `@keyframes np-open` in `globals.css`). Not on the marketing mock (`animate={false}`), not on lesson page turns (they keep the existing turn), not when the reader hides or shows pages.
- **Approved:** Fred, 2026-11-14.
- **Reason:** it gives every note the same physical, notebook-like arrival, in line with the approved notebook concept.
- **Risk:** motion on every page load can feel slow or distracting, can trigger vestibular discomfort, and a 3D transform near the viewport edge could cause horizontal overflow.
- **Mitigation:** CSS only, on an outer stage, so it plays once per mount and never on a re-render, router refresh, page turn or leaf clone (`fill-mode: backwards`, so no transform is left behind); text stays in the DOM, readable and focusable throughout; rotation is about the left edge, which pulls the right edge in, so it cannot widen the page; `prefers-reduced-motion` disables it entirely; the UI audit captures screenshots with animations disabled.
- **Review trigger:** any report of discomfort or of the animation delaying reading, an LCP or INP regression on a notebook page, or a NotebookPage that remounts between steps.

## Academy visual language: "the engineering notebook"

Applies to `apps/web` Academy routes (marketing pages and `/learn`). Same tokens, accent `#C6F115`, canvas `#000`, Inter + JetBrains Mono as the rest of Frixel. Source: `docs/04-product/academy/02-lesson-experience.md` §3, §10.

- **Surfaces: two only.** Dark `fx-card` is for app chrome and data (the lesson header, login, guide controls, capstone briefs and stage cards). `NotebookPage` (`components/notebook/page.tsx`) is for anything read or written by hand: ruled paper, a red margin line, a spiral binding, an optional `dateLine`, and an opening animation. Journal, Plan, Welcome, Start here, the method board, the public portfolio, the lesson sheet, the guide article, the capstone writing panels and the landing mock are all `NotebookPage`. There is no other note surface: do not add `.paper*`, `.nb-panel` or a second panel component (`no-legacy-surfaces.test.ts` fails on them).
- **Page colour roles.** `NotebookPage` defines `--page-bg`, `--page-text`, `--page-text-2`, `--page-line`, `--page-field`, `--page-field-border`, `--page-error` and `--page-accent-text` on `.notebook-page` in `globals.css`: navy ink on cream, the graph theme's values on graph paper, and the dark-theme values in Plain reading (`.study[data-plain="true"]` or a `[data-reading="plain"]` ancestor). Content on a page uses these (`text-[var(--page-text-2)]`, `border-[var(--page-field-border)]`, `pageField`/`pageLabel`/`pageError` from `components/notebook`), never the dark-theme utilities (`text-text-secondary`, `border-neutral-4`, `bg-black`), and never an override block that remaps utilities. A component shared with dark pages gives each role a fallback: `text-[var(--page-text-2,var(--color-text-secondary))]`. `page-contrast.test.ts` reads the three role blocks from `globals.css` and asserts text >= 4.5:1 and field borders and the focus ring >= 3:1 in all three modes.
- **Legacy tokens are aliases.** Inside `.notebook-page`, `--ink`, `--ink-soft`, `--paper`, `--card`, `--note`, `--rule` and `--margin` are aliases of the roles, so `Chip`, `Button surface="paper"` and `HandTitle` follow the page without per-file work. Outside a page, those tokens keep their `.study` values.
- **Spiral binding.** One coil per 32px (the ruled-line pitch), drawn from two SVG masks in `.np-binding` (a punched hole, and a wire loop that wraps over the left edge) coloured by `--spiral-wire`, `--spiral-wire-shade` and `--spiral-hole` (`@theme`, with graph-paper overrides). 44px wide from 600px, 24px on phones. Notebook mode only; Plain reading draws no binding, no rules and no margin line.
- **Mount, do not remount.** The opening animation lives on the outer `.np-stage`; keep a `NotebookPage` mounted (no `key` that changes) while its page is on screen, for example across the Plan, Focus, Check and Reflect steps.
- **Marks:** `Highlight` (lime highlighter), `HandUnderline`, `Bracket`, `StepArrow`, `CircledNumber` in `components/notebook/marks.tsx`. SVG/CSS only, no images. Marks are decorative (`aria-hidden`); meaning is always real text beside them.
- **Components, built once, reused:** `NotebookPage`, `StateBadge` (icon + text + colour, never colour alone), `ProgressRing` (always renders its value as text), `LessonToolbar` (sticky). Import from `@/components/notebook` (`StateBadge` is re-exported there).
- **Margin column:** lesson `:::margin` notes sit in a right-hand column from 1280px (`.has-margin`) and inline below that.
- **Typography:** Instrument Serif only on Academy MARKETING heading accents (e.g. the landing hero line). Never under `/learn`, `/login`, `/invite`. Kalam/Caveat per the recorded exception above (superseding docs 02 §3 on this point).
- **Motion:** the existing CSS blur-reveal, sparingly, on marketing pages only. In the reader, none beyond state transitions (ring, toggle), the lesson page turn, and the one-shot `NotebookPage` opening (recorded exception below). Everything respects `prefers-reduced-motion`.
- **Icons:** No emoji or Unicode glyphs as icons. Use `components/ui/icons.tsx` (SVG, `currentColor`, `aria-hidden`); the meaning always sits in real text beside the icon. Callout icons in lesson HTML are CSS masks in `globals.css`. A unit test (`features/learn/no-glyph-icons.test.ts`) enforces this under `app/(academy)`, `features/learn` and `features/study`.
- **Highlighter:** one rule. The pastel cycle (blue, yellow, pink, green, lilac) is for lesson section headings only; the lime `.hl` is for journal labels. Never lime text on paper.
- **Controls (Academy learner app):** one primary button (`components/ui/button.tsx`, `shape="md"`: lime, `rounded-md`, on dark and paper alike), one outline button (`variant="outline"`, `surface="paper"` on paper), one chip (`features/study/chip.tsx`: selected is lime on dark, ink on paper) and one status badge (`StateBadge`: uppercase mono, 11px, icon + text). `Button` defaults to the pill shape for the company site; learner code passes `shape="md"`.
- **Tokens, not hex:** learner code uses tokens (`text-accent`, `bg-surface-0`, `text-error-text`, `var(--ink)`); raw hex lives only in `globals.css`. Grey text: `text-text-secondary` for secondary body text, `fx-subtle` for labels and meta. Mono labels use `.fx-mono-label` (11px, 0.08em). Nothing below 11px. `no-raw-style.test.ts` enforces the hex and size rules.
- **Reader rules:** ~70ch line length; code blocks scroll inside themselves; no `aria-live` except for status changes (quiz result, read-aloud state, progress save); retrieval prompts use native `<details>`; every control is at least 44px.
- **Content/HTML:** lesson HTML is produced at publish time with `html:false` (ADR-0013). Do not add author-controlled attributes to new containers.
