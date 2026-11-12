# Frixel Admin (`apps/admin`)

Staff-only operations console (ADR-0018). A separate Next.js 16 app on its own host. It has no database access: everything goes through the NestJS API, which authorises every request (ADR-0019).

## Run locally

```bash
# API (needs apps/api/.env with MFA_ENCRYPTION_KEY and http://admin.localhost:3001 in ALLOWED_ORIGINS)
npm -w @frixel/api run start:dev
# Admin console on http://admin.localhost:3001
npm -w @frixel/admin run dev
```

The browser only talks to its own origin: `/api/v1/*` is rewritten to `API_INTERNAL_URL` (default `http://127.0.0.1:4000`, resolved at build time, ADR-0015). Set `ADMIN_PUBLIC_URL` to the public https origin in production so the CSP adds `upgrade-insecure-requests`.

## Structure (v2)

- `src/app/(console)/`: pages on the v2 URL scheme (`/`, `/academy/*`, `/audit`, `/team`, `/settings`, `/site/leads`, `/brand`, `/connect`, `/kukufiti`). v1 paths redirect permanently (`next.config.ts`). `loading.tsx`, `error.tsx` and `not-found.tsx` cover the whole group.
- Navigation, the product switcher and the ⌘K palette (`components/command-palette.tsx`) are built from `GET /admin/registry`; there is no hardcoded nav. Ctrl/⌘+K is handled on the shell root and ignored inside inputs.
- `src/components/ui/`: the seven primitives (DataTable, DetailPage, EntityDrawer, ConfirmDialog, EmptyState, StatTile, StatusPill). Server pages pass data to small client table files (`*-table.tsx`) that define the columns.
- Emails are masked everywhere. The only full address comes from `RevealEmail` (audited reveal endpoints, admin only), held in component state for 30 s.
- Access requests: `?status=pending|decided|all`, `?search=`, `?review=<id>` opens the review drawer (used by ⌘K search results). Batch decisions report each outcome; `failed` shows `error.message` and keeps the row selected.
- Below 768px the requests page shows a queue list and an approve-only bottom sheet.

## Checks

```bash
npm -w @frixel/admin run typecheck
npm -w @frixel/admin run lint
npm -w @frixel/admin run build
# Browser + axe: needs the API and `npm -w @frixel/admin run start` running against a LOCAL database
# (it creates test accounts through the operator CLI, so build the API first: npm -w @frixel/api run build;
#  start that LOCAL API with AUTH_THROTTLE_LIMIT=1000, or the suite trips the real per-IP auth rate limit)
PLAYWRIGHT_CHROMIUM_PATH=/path/to/chromium npm -w @frixel/admin run e2e
```

## Security notes

- CSP with a per-request nonce (`src/proxy.ts`), so **every page is dynamically rendered** (`dynamic = "force-dynamic"` in the root layout). Do not add static pages without revisiting this.
- Host-only session cookie; staff sessions end after 30 min idle / 12 h (ADR-0019).
- Hiding a nav link is convenience, not a control: the API enforces permissions on every route.
- No new UI library. Design tokens are copied from `apps/web`; revisit a shared `packages/ui` if the two drift (ADR-0018).
