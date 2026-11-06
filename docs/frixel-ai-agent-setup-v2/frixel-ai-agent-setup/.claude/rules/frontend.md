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
- Use approved Inter and JetBrains Mono typography and existing design tokens. Do not introduce another typeface or invent brand tokens.
- Verify using scripts declared in `apps/web/package.json`; do not assume root scripts exist.
