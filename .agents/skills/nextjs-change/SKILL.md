---
name: nextjs-change
description: Make or review a change in Frixel Labs apps/web using the installed Next.js version and its bundled documentation. Use for App Router, React, TypeScript, styling, routing, metadata, or frontend performance work.
---

# Work in the Next.js application

1. Read root `AGENTS.md` and `apps/web/AGENTS.md`.
2. Inspect `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/next.config.ts`, and the relevant source files.
3. Resolve the installed Next.js version and read the relevant docs under `node_modules/next/dist/docs/`. Do not rely on prior-version memory.
4. Preserve App Router conventions and existing server/client boundaries.
5. Follow current styling, component, and accessibility patterns. Use Inter and JetBrains Mono only.
6. Avoid adding dependencies or client-side JavaScript without a concrete need.
7. Run only checks declared by the app's package scripts.
8. Inspect the diff and report behavior, checks, and limitations.
