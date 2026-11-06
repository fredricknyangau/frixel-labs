# Academy on its own host: report

Branch `feature/academy-subdomain` (from `feature/academy-v1`). ADR-0016. Nothing pushed, merged, rebased or reset.

## 1. Commits

| Commit | Content |
|---|---|
| `e965dd6` | ADR-0016 + ADR index (ADR-0003 entry now says "hosts: see ADR-0016") |
| `a3566d9` | `src/config/hosts.ts` (single source), `.env.example`, README, 6 unit tests (`npm test`) |
| `c9a5bab` | Every main-site Academy CTA now goes through `academyHref()` |
| `041efbf` | Two root layouts, `src/proxy.ts` host routing, per-host sitemap/robots, `/request-access`, Academy `/privacy`, Academy header/footer, canonical metadata |
| `5b7ea06` | API: `ALLOWED_ORIGINS` CSRF allow-list incl. the Academy host; host-only cookie assertions |
| `4d21123` | **Bug fix** (found in testing): `/auth/me` was rate-limited (see section 8) |
| `99fd9f0` | `next` / `eslint-config-next` 16.3.8 -> 16.4.5 (critical advisory) + README dev note |
| `1384b05` | `skipProxyUrlNormalize: true`: on Next 16.4.5 cross-host redirects came back with a relative `Location` and looped; fixed (see section 9) |
| (last) | docs: README / `.env.example` dev guidance |

## 2. Routing table (HOST mode)

`H(main)` = `NEXT_PUBLIC_SITE_URL` host, `H(academy)` = `NEXT_PUBLIC_ACADEMY_URL` host. Unknown hosts are treated as the main site. Redirect targets are built from config, never from the request Host.

| Host | Path | Result |
|---|---|---|
| main | `/`, `/services`, `/company`, `/contact`, `/privacy`, `/work/*`, `/sitemap.xml`, `/robots.txt` | served (company site layout; sitemap lists **no** Academy URLs) |
| main | `/academy`, `/academy/*` | **308** -> Academy host, prefix stripped (`/academy/paths/x?a=1` -> `<academy>/paths/x?a=1`) |
| main | `/learn/*`, `/login`, `/invite/*` | **308** -> Academy host, same path + query |
| academy | `/` | rewrite -> internal `/academy` |
| academy | `/paths/[slug]`, `/courses/[slug]`, `/request-access`, `/privacy` | rewrite -> internal `/academy/...` |
| academy | `/sitemap.xml`, `/robots.txt` | rewrite -> internal `/academy/sitemap.xml`, `/academy/robots.txt` (Academy URLs only) |
| academy | `/learn/*` | served; **307** -> `/login?next=<path>` on the Academy host when there is no session cookie |
| academy | `/login`, `/invite/[token]` | served (compact learner layout) |
| academy | `/services`, `/work/*`, `/company`, `/contact` | **308** -> main host, same path + query |
| academy | `/academy`, `/academy/*` (internal prefix) | **308** -> clean URL on the Academy host (one canonical address) |
| academy | `/api/v1/*` | proxied to the API (rewrite in `next.config.ts`), same-origin on each host |
| any | `/_next/*`, `/icon.png`, other static files | passed through |

**PATH mode** (`NEXT_PUBLIC_ACADEMY_URL` unset; production default): no host redirects. Academy at `/academy`, `/academy/paths/x`, `/academy/courses/x`, `/academy/request-access`, `/academy/privacy`; learner routes stay `/learn`, `/login`, `/invite`. Main `robots.txt` lists both sitemaps and disallows `/learn`, `/login`, `/invite`. `academyHref("/paths/x")` yields `/academy/paths/x`; `academyHref("/learn")` yields `/learn`.

Internal folder layout (reason): `app/(site)` and `app/(academy)` are root layouts; Academy public pages live at the internal prefix `/academy/*` and learner/auth pages at `/learn`, `/login`, `/invite`. Those internal paths are exactly PATH-mode URLs, so one set of files serves both modes with zero duplication; HOST mode only adds rewrites/redirects in `proxy.ts`.

## 3. Environment variables

| Variable | Dev | Preview | Production |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` (build) | `http://localhost:3000` (to exercise every redirect locally use `http://site.localhost:3000`, see section 9) | preview URL of the deployment | `https://frixellabs.com` |
| `NEXT_PUBLIC_ACADEMY_URL` (build) | `http://academy.localhost:3000` (default in `next dev` if unset) | unset (PATH mode) unless you have a second preview hostname | `https://academy.frixellabs.com` |
| `API_INTERNAL_URL` (build **and** runtime) | `http://127.0.0.1:4000` | the preview API | the production API's internal address |
| API `ALLOWED_ORIGINS` | `http://localhost:3000,http://academy.localhost:3000` | the preview web origin(s) | `https://frixellabs.com,https://academy.frixellabs.com` |
| API `INVITE_BASE_URL` (optional) | `http://academy.localhost:3000` | preview Academy origin | `https://academy.frixellabs.com` |
| API `TRUST_PROXY_HOPS` | 1 | 1 | 1 (Next rewrite = one hop) |

URLs are validated at startup (absolute http(s), origin only, different hostnames). `PUBLIC_ORIGINS` still works in the API as a fallback alias for `ALLOWED_ORIGINS`.

## 4. Changed links

Main site (all via `academyHref()`, which yields an absolute Academy URL in HOST mode and `/academy/...` in PATH mode):

| Where | Before | After |
|---|---|---|
| Navbar + mobile nav "Academy" | `/academy` | `academyHref("/")` |
| Footer > Academy "Academy" | `/academy` | `academyHref("/")` |
| Footer > Academy "Register interest" | `/academy#register-interest` | replaced by "Request access" -> `academyHref("/request-access?course=relational-foundations")` |
| Footer > Academy (new) | n/a | "Learner sign-in" -> `academyHref("/login")` |
| Homepage Academy section, primary | `/contact?engagement=academy` ("Register interest in the PostgreSQL pilot") | "Explore Frixel Academy" -> `academyHref("/")` |
| Homepage Academy section, secondary (new) | n/a | "Request access to the PostgreSQL pilot" -> `academyHref("/request-access?course=relational-foundations")` |
| `/contact?engagement=academy` | form only | adds a notice linking to the Academy `/request-access`; the form still works |
| `/privacy` (main) | contained learner-account text | contact-form data only; links to the Academy privacy notice |

Academy site:

| Where | Link |
|---|---|
| Landing, course page | "Request access" -> `/request-access` (course preselected via `?course=`); "Sign in" -> `/login`; signed-in: "Continue learning" -> `/learn` |
| Header | Paths / How it works / Capstone (anchors on the landing page), "Sign in" or "My learning" depending on the session cookie's presence; `<details>` menu below `md` so it never wraps at 320px |
| Footer | "A Frixel Labs initiative" -> main site, Privacy, Request access, Learner sign-in |
| Learner area | "Back to Frixel Labs" (footer of the compact layout) -> `siteHref("/")` |
| Path page -> course pages, landing -> path pages | `academyHref("/paths/..")`, `academyHref("/courses/..")` |

`academyInterestHref` was removed from `config/site.ts`. A grep for `"/academy`, `"/learn`, `"/login`, `"/invite` outside `config/hosts.ts`, `proxy.ts`, the learner area and the Academy pages returns only helper-based usage.

New Academy pages: `/request-access` (reuses `ContactForm` + the single `buildMailto` helper; topic "Academy access"; `?course=` accepted only as a plain slug) and the Academy `/privacy` (learner data, retention, deletion; still marked draft).

## 5. Verification results

Environment: production builds (`next build` + `next start`), API on port 4001, fresh `frixel_accept` DB, headless Chrome via Playwright (installed outside the repo, scratch only). `*.localhost` resolves to loopback in Chromium and Firefox. **Safari:** may need `127.0.0.1 academy.localhost site.localhost` in `/etc/hosts` (not tested).

| Check | Result |
|---|---|
| `next lint`, `tsc --noEmit` (web) | clean |
| `next build`, HOST mode (`NEXT_PUBLIC_ACADEMY_URL` set) and PATH mode (unset), on Next 16.3.8 and again on 16.4.5 | both pass (PATH mode smoke-tested by curl on 16.3.8 only) |
| Web unit tests (`npm test`, Node test runner) | 6 passed |
| API lint / tsc | clean |
| API tests | see section 7 |
| `curl -H "Host: ..."` matrix (main, academy, unknown hosts), HOST mode | every row of the routing table behaves as specified; unknown hosts get the main site; `academy.localhost.evil.example` is *not* treated as the Academy; a forged host cannot change a redirect target |
| Per-host `sitemap.xml` / `robots.txt` | main lists company URLs only; Academy lists `/`, `/request-access`, `/privacy`, `/paths/..`, `/courses/..` only; Academy robots disallows `/learn`, `/login`, `/invite` |
| Canonicals | company pages: main host; Academy pages: the clean Academy URL (`<academy>/paths/x`), even when reached through the internal path; PATH mode: `/academy/...` |
| Browser redirects (8 cases) | all end at the expected URL after one 308 (e.g. `academy/services` -> `site/services`, `site/academy/paths/x?a=1` -> `academy/paths/x?a=1`, `academy/academy/privacy` -> `academy/privacy`) |
| Learner loop on the Academy host | invite (link built on the Academy host) -> accept -> login -> dashboard -> lesson -> quiz -> complete -> logout -> `/learn` redirects to `/login?next=%2Flearn`: pass |
| `?next=` safety | `https://evil.example/x`, `//evil.example/x`, `/\evil.example` all land on `/learn` on the Academy host; a relative `?next=` is honoured |
| Session cookie | `domain=academy.localhost`, HttpOnly, SameSite=Lax; **0 cookies visible to the company host** (also asserted in an API e2e: no `Domain` attribute) |
| Capstone page `/learn/capstone/[slug]` | **first time in a browser**: opens, creates a project, submits stage 1, shows "Submitted, waiting for review"; no fix was needed in the page itself |
| Link audit | 22 unique links from 11 pages (company + Academy), followed with redirects: **0 problems**, no 404s, no loops |
| Responsive matrix, Academy host, 6 viewports (320x568, 390x844, 768x1024, 1280x800, 1920x1080, 844x390) x 10 pages (landing, path, course, request-access, privacy, login, dashboard, outline, lesson, capstone) | **60 of 60 clean** (0 px horizontal overflow, no targets under 44 px, one `main` and one `h1` each); keyboard: 0 of 25 tab stops without a visible focus indicator; mobile outline drawer opens and closes by keyboard. File: `academy-host-responsive-matrix.md` |

Files: `subdomain-verify.md` (browser/link log), `academy-host-responsive-matrix.md`, screenshots `sub-*.png`.

## 6. npm audit triage

Before: 10 findings (9 moderate, 1 critical). After: **0 runtime (`--omit=dev`) findings.**

| Finding | Scope | Action |
|---|---|---|
| `next` 16.0.0-16.4.0, critical: unauthenticated RCE in the Image Optimization API (GHSA-2464-fhr4-w9xw) and a Server Actions DoS (GHSA-p3m5-59mp-jv5r) | **runtime** (any Next server exposes `/_next/image`) | **Fixed**: `next` and `eslint-config-next` 16.3.8 -> 16.4.5 (minor, flagged non-breaking). Both modes rebuild and pass. The app never used Server Actions |
| `minimatch` 7.0.0-11.0.0 DoS via globparts (GHSA-g3hv-75wg-m249) in `@nestjs/cli` and `@typescript-eslint/typescript-estree` | **dev-only** (build/lint tooling; never ships) | Not applied: `npm audit fix` reports no safe fix, and the suggested "fix" is a semver-major change of `typescript-eslint`. Revisit when upstream publishes patched ranges |
| `@typescript-eslint/*`, `typescript-eslint`, `eslint-config-next` (transitive via minimatch) | **dev-only** | Same as above |

## 7. Test counts

New API tests: Academy origin accepted, five look-alike origins (`academy.localhost.evil.example`, other port, https, sub-subdomain, `null`) rejected, session cookie has no `Domain`, `/auth/me` not throttled.

**Final full runs (after every change except docs):** API unit **53 passed**; API e2e **80 passed** in 7 files (identity 23, content/catalogue 17, learner 23, capstone 8, auth-throttle 1, health/migrations 8); web unit **6 passed**. The browser verification (section 5) was **re-run on the final build** (Next 16.4.5 + `skipProxyUrlNormalize`): 15 of 15 browser checks OK, link audit 22 links / 0 problems.

## 8. Bug found and fixed along the way

`/auth/me` was behind the same per-IP throttle (20/min) as login. The learner layout calls `/auth/me` on **every page render**, so a fast session got a 429 and the header silently fell back to the logged-out nav ("Academy" link instead of the name and "Sign out"). The throttler now guards only login and invite-accept; `auth-throttle.e2e-spec.ts` proves login is limited while `/auth/me` is not. This predates the subdomain work (it was in the S1 code) and was only exposed by the longer end-to-end run.

## 9. Known limits and caveats

- **`skipProxyUrlNormalize`:** on Next 16.4.5 the default proxy normalization rewrote cross-host redirects to relative `Location`s, which looped (found by re-running the browser verification after the security bump). `next.config.ts` now sets `skipProxyUrlNormalize: true`, so redirects are sent exactly as written; rewrites are unaffected (verified).
- **Dev-only redirect quirk (company site on `localhost`):** Next's server still relativizes a redirect whose target host equals its own bind host (`localhost:3000`). With `NEXT_PUBLIC_SITE_URL=http://localhost:3000` (the code default, as specified) the Academy -> company redirects loop locally; this was reproduced on the final build. It does not affect production hostnames or redirects to the Academy host. `.env.example` therefore recommends `http://site.localhost:3000` for the company site in dev, and the README explains it. Do not start the server with `-H 127.0.0.1` (breaks the rewrites).
- The default dev combination (`localhost` + `academy.localhost`) is otherwise verified: Academy pages, rewrites, redirects to the Academy host, sitemap/robots.
- The Academy 404 page is the company site's default; an Academy-styled not-found is not built.
- The capstone page always renders the form for every open stage (8 forms); a collapsed "next step only" layout would be calmer.
- Sitemap entries for paths/courses come from the live API; if the API is down the sitemap lists only the three static Academy URLs.
- Static `next/font` fonts are loaded by both root layouts (same files, same tokens). Instrument Serif is used only by Academy **marketing** headings (`PageHeader`); `/learn`, `/login`, `/invite` never use it.
- Not verified here: real DNS/TLS, Safari, real devices, a hosting provider's handling of `proxy.ts` host rewrites (the verification used `next start`).

## 10. Go-live checklist (when Fred buys the domain)

1. Buy/confirm `frixellabs.com`; decide the production API's internal address.
2. **Hosting project:** add **both** domains (`frixellabs.com` and `academy.frixellabs.com`) to the same Next.js project (same deployment serves both hosts).
3. **DNS:** apex (`frixellabs.com`) A/ALIAS (or the provider's apex record) to the host; `academy` **CNAME** to the provider's target. Optionally `www` -> apex.
4. **TLS:** make sure the host issues certificates for both names (managed/automatic certificates normally cover them once both domains are attached). Confirm HTTPS works on both before the next steps.
5. **Env vars (web), set for the production environment:** `NEXT_PUBLIC_SITE_URL=https://frixellabs.com`, `NEXT_PUBLIC_ACADEMY_URL=https://academy.frixellabs.com`, `API_INTERNAL_URL=<internal API URL>`.
6. **Rebuild/redeploy the web app.** `NEXT_PUBLIC_*` and the `/api/v1` rewrite are resolved at build time; changing them without rebuilding does nothing.
7. **API env:** `ALLOWED_ORIGINS=https://frixellabs.com,https://academy.frixellabs.com`, `INVITE_BASE_URL=https://academy.frixellabs.com`, `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`. Restart the API. (Secure cookies turn on automatically because the origins are not localhost.)
8. Set `contactEmail` in `apps/web/src/config/contact.ts` (still empty: every mailto has no recipient; existing deploy blocker) and publish the real content (`publish-content`), create the capstone (`seed-capstone`), then invite learners (`create-invite`, `grant-access`).
9. **Smoke test on production:** `https://frixellabs.com/academy` -> 308 to `https://academy.frixellabs.com/`; `https://academy.frixellabs.com/services` -> 308 to the main site; `/sitemap.xml` and `/robots.txt` on each host; sign-in on the Academy host sets a **host-only** `Secure` cookie (DevTools > Application > Cookies shows no cookie on `frixellabs.com`); invite link opens on the Academy host.
10. Search Console: add both properties and submit each sitemap. Update the main `/privacy` and Academy `/privacy` drafts after legal review (retention, deletion procedure, hosting providers).
11. Keep `PUBLIC_ORIGINS` out of production config (it is only a fallback alias).
