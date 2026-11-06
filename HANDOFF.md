# Homepage redesign — handoff to local Claude Code

Built and verified in a cloud session (Next 16.3.8, React 19.2.8): `tsc` clean, `npm run lint` clean,
production build passes (fonts swapped to npm packages only because the sandbox can't reach Google Fonts).

## Approved decisions (by Fred, 2026-11-06)
- Instrument Serif approved as a display-accent face (italic second line of headings only).
- Keep accent token `#C6F115`; canvas token changed to `#000000`.
- Add `framer-motion@12` for scroll/entrance motion (blur-to-focus reveals, HUD trace).

## What's in this archive (paths relative to repo root)
- `apps/web/src/app/globals.css` — existing file extended: canvas #000, `--font-serif`, keyframes, `.glass`, `.grid-dots`, `.eyebrow`.
- `apps/web/src/app/layout.tsx` — existing file + Instrument_Serif via next/font/google + MotionProvider wrapper.
- `apps/web/src/app/page.tsx` — composes the new sections; keeps `<main id="main-content">`.
- `apps/web/src/components/home/*` — hero, pillars, process, engineering, academy, cta, light-stream, pipeline-hud, `_primitives`.
- `apps/web/src/components/motion/*` — reveal, split-headline, motion-provider.
- `apps/web/src/config/home-content.ts` — all homepage copy (no fabricated clients/metrics).
- `.handoff-reference/*.new-design.tsx` — the nav/footer styling used in the cloud build. NOT to be copied in; merge into the existing components.

## Remaining tasks for the local agent
1. `git status` — confirm a clean tree for apps/web; nothing else editing it (see docs/agent-setup/collaboration.md).
2. `cd apps/web && npm install framer-motion@12`
3. Merge the new visual design into the EXISTING `components/layout/navbar.tsx`, `mobile-nav.tsx`, `footer.tsx`
   using `.handoff-reference/*` as the target look (blurred sticky bar, Nairobi EAT clock pill, accent CTA,
   hairline borders). Keep existing a11y (skip link / mobile-nav behaviour) and `config/site.ts` as the nav source;
   add "How we build" (#process) and "Engineering" (#engineering) nav items there.
4. Replace `components/home/_primitives.tsx` Button/Section with the existing `components/ui/button.tsx`,
   `section.tsx`, `container.tsx` where they fit (add a variant rather than a second Button). Avoid two design systems.
5. Delete the empty `components/home/hero-code.tsx` if unused.
6. Record approvals: Instrument Serif in `.claude/rules/frontend.md` + AGENTS.md §5; framer-motion rationale.
7. `/contact` doesn't exist yet — every "Start a project" CTA points there. Either build the contact slice or
   point CTAs to a mailto Fred chooses.
8. Verify: `npm run lint`, `npm run build`, check 1440px + 390px (no horizontal scroll), reduced-motion on.
9. Do not commit until Fred reviews the diff. Then remove `.handoff-reference/`, `HANDOFF.md`, and the tarball.

Suggested commit: `feat(web): homepage redesign — glass HUD, blur-reveal motion, serif accent`
