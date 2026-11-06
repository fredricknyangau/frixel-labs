# apps/web

Next.js 16 app serving **two sites from one codebase**: the Frixel Labs company site and Frixel Academy (ADR-0016). Read `AGENTS.md` first: this is not the Next.js you may remember.

## Scripts

`npm run dev` · `npm run build` · `npm run start` · `npm run lint` · `npm test` (host-config unit tests, Node's built-in runner).

## Hosts: two modes

All hosts come from `src/config/hosts.ts`. Never hard-code a host or an `/academy` path: use `siteHref(path)` and `academyHref(path)`.

| | HOST mode (`NEXT_PUBLIC_ACADEMY_URL` set) | PATH mode (unset; production default) |
|---|---|---|
| Company site | `NEXT_PUBLIC_SITE_URL` | same host |
| Academy | its own host, clean URLs: `/`, `/paths/x`, `/courses/x`, `/request-access`, `/privacy`, `/learn/...`, `/login`, `/invite/...` | same host under `/academy/*`; `/learn`, `/login`, `/invite` keep their paths |
| Redirects between hosts | yes (308, built from config) | none |
| Session cookie | host-only on the Academy host | host-only on the main host |

### Environment variables

| Variable | When | Meaning |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | **build** | Absolute origin of the company site. Default `http://localhost:3000` |
| `NEXT_PUBLIC_ACADEMY_URL` | **build** | Absolute origin of the Academy. Unset = PATH mode. `next dev` defaults it to `http://academy.localhost:3000` |
| `API_INTERNAL_URL` | **build and runtime** | NestJS API address as seen from the web server (default `http://127.0.0.1:4000`) |

Both URLs are validated at startup (absolute http(s), origin only, different hostnames). `NEXT_PUBLIC_*` are inlined at build time and rewrites resolve at build time: **change a host => rebuild**.

### Local development

```bash
docker compose up -d && (cd ../api && npm run build && npm run start:dev)   # API on :4000
cp .env.example .env.local
npm run dev
# company site  http://localhost:3000
# Academy       http://academy.localhost:3000   (*.localhost resolves to 127.0.0.1 in Chromium and Firefox)
```

Safari may not resolve `academy.localhost`; add `127.0.0.1 academy.localhost` to `/etc/hosts`. Also start the API with `ALLOWED_ORIGINS=http://localhost:3000,http://academy.localhost:3000` (see `apps/api/.env.example`).

### Known dev-only quirk (Next redirect relativization)

Next turns a redirect into a *relative* one when the target host equals the host the Next server itself is bound to (`localhost:3000` by default). If the company site is `http://localhost:3000`, the Academy -> company redirects (`academy.localhost:3000/services`) therefore loop **in local dev/start**. Redirects *to* the Academy host and everything in production (distinct public hostnames) are unaffected. To exercise every redirect locally, give the company site its own hostname:

```bash
NEXT_PUBLIC_SITE_URL=http://site.localhost:3000 NEXT_PUBLIC_ACADEMY_URL=http://academy.localhost:3000 npm run dev
# and for the API:  ALLOWED_ORIGINS=http://site.localhost:3000,http://academy.localhost:3000
```

Do not start the server with `-H 127.0.0.1`: it changes how Next builds internal URLs and breaks the Academy rewrites.

### How routing works

`src/proxy.ts` matches the request's `Host` header against the **configured** hostnames only (unknown hosts get the main site), redirects between hosts using URLs built from config (never from the request), and on the Academy host rewrites clean URLs to the internal ones (`/paths/x` -> `/academy/paths/x`). Two root layouts (`app/(site)`, `app/(academy)`) give each site its own `<html>`, header, footer, metadata, sitemap and robots. See ADR-0016.
