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
- Use approved Inter and JetBrains Mono typography and existing design tokens. Do not introduce another typeface or invent brand tokens. The only exception is Instrument Serif, recorded below.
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
