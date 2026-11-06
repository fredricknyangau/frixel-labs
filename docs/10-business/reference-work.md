# Frixel Labs - Reference Work and Founder Record

**Status:** Approved by Fred (maintainer), 2026-11-06
**Scope:** What the public website may say about reference projects, the founder and published writing
**Source of wording:** the founder's portfolio (`~/Dev/Projects/Personal/portfolio`, read-only):
`src/data/projects.ts`, `src/data/experience.ts`, `src/data/writing.ts`, `src/components/About.tsx`,
`src/components/Leadership.tsx`, `src/pages/Services.tsx`.

This document is the only source, besides the rest of `/docs`, for proof-of-work content on the website.
If a statement is not here or elsewhere in `/docs`, it does not go on the site. Quotes below are the
portfolio's exact wording. Where the site shortens a passage it may only remove text, never add claims.

## Approved decisions (2026-11-06)

- **Frixel Connect** is pre-deployment, verified against the Daraja sandbox and a RouterOS test
  environment. It is Frixel engineering work shown as proof of work. It is **not a product offered for sale**:
  SaaS and other products are a future direction (`00-company/blueprint.md` §6, §15).
- **KukuFiti** is live on Render. It was built by the founder. It is **not client work**.
- **The founder** is Fredrick Nyang'au, founder of Frixel Labs. Only the facts below may be used.
- **Published writing:** the two modular-monolith articles listed below.
- **ADR titles and decisions** (`docs/02-adr/`) may be shown publicly.
- **The contact route uses `mailto:`** until a backend exists. Building the backend is a separate, later task.

## Frixel Connect

Portfolio name: "Frixel Connect: ISP Billing Platform" (experience entry: "Frixel Connect: WiFi & Fiber ISP Billing Platform (Self-directed)").

**Status badge (exact, from `Services.tsx`):** `Pre-deployment · Sandbox/Test-Verified`
**Deployment target (exact):** "Pre-deployment (Docker Compose target; verified with Daraja sandbox and RouterOS test environment)"

### May be claimed

- Tagline: "Multi-tenant backend platform connecting ISP billing, M-Pesa payments, and MikroTik network automation."
- Problem: "ISP billing and customer operations require payments, customer accounts, network provisioning, vouchers, and tenant-specific operations to work together. Fragmented manual workflows cause billing discrepancies, delayed service activation, and operational overhead."
- Solution: "A multi-tenant backend system connecting billing, M-Pesa payment workflows, networking infrastructure, and asynchronous background processing into a single auditable architecture."
- Constraints / status: "Pre-deployment architecture verified in sandbox and test environments. Payment handling and webhook lifecycles are validated against the Safaricom Daraja API sandbox. Network provisioning, user secret creation, and bandwidth queue management are tested against MikroTik Cloud Hosted Router (CHR) virtual instances via WireGuard tunnels. Production deployment on cloud infrastructure is the next phase."
- Verification (exact):
  - "Daraja API Sandbox: Verified end-to-end C2B webhook reception, STK Push initiation, callback signature handling, and duplicate callback rejection."
  - "MikroTik CHR Test Environment: Tested WireGuard tunnel establishment, automated router configuration via generated .rsc onboarding scripts, and user provisioning/deprovisioning via the RouterOS v7 REST API."
  - "Raw SQL Query Verification: Validated parameterized SQL queries against PostgreSQL 16 schema constraints and checked transaction atomicity under concurrent execution."
- Result (exact, from the portfolio's project record): "The core billing and provisioning pipeline was verified end-to-end against the Daraja sandbox and MikroTik Cloud Hosted Router test instances". The site stops at that clause.
- Design decisions, with the portfolio's rationale: UNIQUE constraint on `mpesa_receipt_number` as idempotency key; arq (asyncio-native) over Celery; WireGuard tunnel for all MikroTik REST API access; append-only ledger for reseller wallet balances; raw SQL via asyncpg without an ORM; consistent tenant rejection (404) on cross-tenant access. These are described as **design decisions**, not as production behaviour.
- Stack as listed in the portfolio, limited to: FastAPI, Python 3.12, PostgreSQL 16, asyncpg, arq, Redis, React 19, TypeScript, Docker, WireGuard, M-Pesa Daraja, MikroTik RouterOS REST API.

### May not be claimed

- That it serves, or has served, any ISP, tenant, customer or reseller. The portfolio's sentence "Frixel Connect is a multi-tenant SaaS platform serving many ISP businesses (tenants) on one deployment" must not be used. Allowed instead: "designed to host many ISP businesses (tenants) on one deployment".
- That it is a product, a SaaS offering, or available for purchase, trial or demo. The portfolio's tags "SaaS" and "Full-Stack" and the "Demo Landing Page" link are not used.
- Any production deployment, uptime, volume, revenue or user number.
- The portfolio's situation statement "Kenyan ISP operators routinely spend hours manually reconciling M-Pesa payments against router configurations..." (an unsourced claim about a market).
- Africa's Talking SMS delivery, FreeRADIUS, KRA eTIMS and the super-admin portal: listed in the portfolio's architecture text and diagram but not in its verification list.
- "proving reliable automated activation without manual router intervention" (stronger than the verification supports).
- Private repository contents. The portfolio says: "private repository access available on request." The site gives no repository link.

## KukuFiti

Portfolio name: "KukuFiti".

**Status badge (exact):** `● Live`
**Deployment target (exact):** "Render (PaaS) · REST API with OpenAPI documentation"

### May be claimed

- Tagline: "FastAPI backend and analytics system for poultry operations - enforcing business rules and flock tracking in PostgreSQL."
- Problem: "Broiler farming requires tracking flock cycles, mortality, feed usage, and expenses. Manual records make it difficult to connect operational performance with financial results and detect health anomalies before losses occur."
- Solution: "A FastAPI backend and analytics system for centralizing flock-cycle records, mortality tracking, feed/expense data, and domain calculations."
- Scope (exact): "The backend REST API is deployed on Render (PaaS) with public OpenAPI documentation; the web client is deployed on Vercel. The system is designed for single-farm broiler lifecycle operations, focusing on core biological and operational metrics rather than automated IoT sensor hardware."
- Result (exact): "The application runs on Render, providing automated FCR calculations, reliable validation against invalid flock data, and an interactive interface for managing poultry production cycles."
- Verification (exact): "OpenAPI Validation: Full endpoint schema compliance verified via interactive FastAPI Swagger documentation." and "Query Correctness: Raw SQL CTE aggregations for FCR and cumulative mortality tested against known flock lifecycle datasets to ensure mathematical precision."
- Design decisions, with the portfolio's rationale: raw SQL and Common Table Expressions for analytics; database-level CHECK constraints for business rules; modular monolith over microservices; numbered SQL migrations over automated ORM diffs.
- "Built by the founder" (experience entry: "Backend Engineer, KukuFiti (Self-directed)", "Deployed a modular FastAPI backend to Render for poultry farm management...").
- Live app: https://kukufiti.vercel.app/ . Backend code: https://github.com/fredricknyangau/broiler_management_app_backend (both stated in the portfolio's project record).

### May not be claimed

- That it is client work, that it has customers, or any number of farms, farmers, flocks or users.
- "Same REST API serves both the web dashboard and a native Flutter mobile client used by farmers in the field": the adoption claim ("used by farmers in the field") is not used.
- Any improvement in farm outcomes, losses avoided or profitability.

## Founder

**Name:** Fredrick Nyang'au. **Role at Frixel:** Founder. No other title is used.

Facts stated in the portfolio (`About.tsx`, `Leadership.tsx`, `experience.ts`) that may be used:

- Founder & Team Lead, Backend Software Engineers 2026 Community, January 2026 to present. Exact description: "A structured backend engineering study community I founded in January 2026. The goal: move a small group of engineers from tutorials to production systems."
- Education: Bachelor of Science in Information Technology, Kabarak University, September 2021 to December 2025.
- ICT Intern, Huduma Centre Nakuru, January 2025 to April 2025.
- Builder of KukuFiti and Frixel Connect (see above).
- Author of the two published articles below.
- Portfolio: https://fredricknyangau.vercel.app (the portfolio's default site URL).

May not be used: the personal email address in the portfolio; "Junior Backend Engineer" or "open to full-time roles" (a job-seeking statement, not a Frixel title); social-media links; a location; "Kenya/East Africa/Worldwide" service-area claims.

## Published writing

Both entries have status `published` and `publishedAt: 2026-05-12` in `src/data/writing.ts`.

1. **Modular Monolith Backend Systems**: https://dev.to/fredricknyangau/modular-monolith-backend-systems-479l
   "How I structure FastAPI projects into domain modules with a shared database, clean internal boundaries, and numbered migrations - without prematurely reaching for microservices."
2. **Modular Monolith System Architecture Paradigm**: https://coderlegion.com/20040/modular-monolith-system-architecture-paradigm
   "Cross-posted on CoderLegion. Covers the same core pattern of domain-bounded modules, a shared PostgreSQL database, and numbered migrations, with additional discussion on when a modular monolith is the right call versus microservices."

On the site, the articles are attributed to the founder by name, and the first-person wording ("How I structure...") is rewritten in the third person without changing its meaning.

## Notes for maintainers

- Frixel Connect's status must change here first (for example when production deployment happens) before the site's badge or wording changes.
- This document does not make Frixel Connect or KukuFiti part of the current offering described in `00-company/blueprint.md`.
