/**
 * Case studies. Wording is the founder portfolio's, as recorded in
 * docs/10-business/reference-work.md (approved 2026-11-06). That document lists what may and
 * may not be claimed; in particular Frixel Connect is pre-deployment and not a product for sale,
 * and KukuFiti is not client work. Nothing here may add a claim that document does not allow.
 */

export type DiagramNode = { title: string; sub?: string; dashed?: boolean };
export type DiagramLane = { label: string; nodes: readonly DiagramNode[] };

export interface CaseStudy {
  slug: string;
  name: string;
  status: string;
  statusTone: "accent" | "neutral";
  deployment: string;
  tagline: string;
  description: string;
  problem: string;
  solution: string;
  architecture: { intro: readonly string[]; lanes: readonly DiagramLane[]; caption: string };
  decisions: readonly { decision: string; why: string }[];
  outcomes: { verifiedLabel: string; verified: readonly string[]; result: string; scope: string };
  stack: readonly string[];
  links: readonly { label: string; href: string }[];
}

export const caseStudies: readonly CaseStudy[] = [
  {
    slug: "frixel-connect",
    name: "Frixel Connect",
    status: "Pre-deployment · Sandbox/Test-Verified",
    statusTone: "neutral",
    deployment: "Pre-deployment (Docker Compose target; verified with Daraja sandbox and RouterOS test environment)",
    tagline: "Multi-tenant backend platform connecting ISP billing, M-Pesa payments, and MikroTik network automation.",
    description:
      "Case study: Frixel Connect, a pre-deployment multi-tenant backend for ISP billing, M-Pesa payments and MikroTik network automation, verified against the Daraja sandbox and a RouterOS test environment.",
    problem:
      "ISP billing and customer operations require payments, customer accounts, network provisioning, vouchers, and tenant-specific operations to work together. Fragmented manual workflows cause billing discrepancies, delayed service activation, and operational overhead.",
    solution:
      "A multi-tenant backend system connecting billing, M-Pesa payment workflows, networking infrastructure, and asynchronous background processing into a single auditable architecture.",
    architecture: {
      intro: [
        "The backend is a FastAPI modular monolith with hard module boundaries: each domain (authentication, payments, vouchers, subscriptions, wallets, routers) owns its own router, schemas, and service layer. It is designed to host many ISP businesses (tenants) on one deployment.",
        "Raw SQL via asyncpg with no Object-Relational Mapping; every financial query is explicit and auditable.",
        "The core payment pipeline: a customer initiates an M-Pesa STK Push, the Daraja webhook arrives, an idempotency check runs via a UNIQUE constraint on mpesa_receipt_number, the payment is confirmed in PostgreSQL, and an arq background job provisions a MikroTik hotspot user or PPPoE secret via the RouterOS REST API.",
        "MikroTik routers are reached through a WireGuard Virtual Private Network tunnel, never exposed to the internet.",
      ],
      lanes: [
        { label: "1 · Payment intake", nodes: [{ title: "Safaricom Daraja", sub: "STK Push · webhook callback", dashed: true }, { title: "Payments module", sub: "idempotency check" }] },
        { label: "2 · Backend", nodes: [{ title: "FastAPI modular monolith", sub: "auth · payments · vouchers · subscriptions · wallets · routers" }, { title: "PostgreSQL 16", sub: "UNIQUE mpesa_receipt_number" }] },
        { label: "3 · Provisioning", nodes: [{ title: "Redis", sub: "arq job queue" }, { title: "arq worker", sub: "background provisioning" }, { title: "WireGuard tunnel", sub: "private transit" }, { title: "MikroTik RouterOS v7", sub: "REST API · hotspot / PPPoE", dashed: true }] },
      ],
      caption: "Payment-to-provisioning flow. Dashed boxes are external systems.",
    },
    decisions: [
      {
        decision: "UNIQUE constraint on mpesa_receipt_number as idempotency key",
        why: "Safaricom Daraja retries webhooks on network timeouts. Application-level duplicate checks using SELECT before INSERT are vulnerable to race conditions under concurrent delivery. Enforcing UNIQUE at the database layer ensures duplicate deliveries fail atomically, preventing double-provisioning while acknowledging the webhook cleanly.",
      },
      {
        decision: "arq (asyncio-native) over Celery for background job queue",
        why: "FastAPI BackgroundTasks runs in-process: a container restart during a network blip can drop jobs silently. arq is asyncio-native, integrates cleanly with asyncpg, and persists jobs in Redis so they survive process restarts. Offloading router provisioning to arq allows payment webhooks to acknowledge immediately with 200 OK while provisioning retries safely in the background.",
      },
      {
        decision: "WireGuard VPN tunnel for all MikroTik REST API access",
        why: "Exposing the MikroTik REST API on a public port makes the router's admin interface internet-accessible. WireGuard runs natively in RouterOS version 7: management traffic is routed through encrypted tunnels, keeping router administrative interfaces dark to the public internet.",
      },
      {
        decision: "Append-only ledger for reseller wallet balances",
        why: "A mutable wallet_balance column on users creates race conditions under concurrent debits. An append-only wallet_transactions table stores every credit and debit with row-level locks (SELECT FOR UPDATE), guaranteeing auditability and mathematical consistency.",
      },
      {
        decision: "Raw SQL via asyncpg without Object-Relational Mapping",
        why: "Every query in a financial system must be explicit and auditable. Parameterized SQL ($1, $2) via asyncpg provides full query control and direct access to PostgreSQL constraints without hidden queries, N+1 issues, or ORM translation overhead.",
      },
      {
        decision: "Consistent tenant rejection on cross-tenant resource access",
        why: "Every protected endpoint queries with WHERE id = $1 AND tenant_id = $2. If a resource exists but belongs to another tenant, the query returns no rows (404), preventing resource existence probing across tenants.",
      },
    ],
    outcomes: {
      verifiedLabel: "What was verified",
      verified: [
        "Daraja API Sandbox: Verified end-to-end C2B webhook reception, STK Push initiation, callback signature handling, and duplicate callback rejection.",
        "MikroTik CHR Test Environment: Tested WireGuard tunnel establishment, automated router configuration via generated .rsc onboarding scripts, and user provisioning/deprovisioning via the RouterOS v7 REST API.",
        "Raw SQL Query Verification: Validated parameterized SQL queries against PostgreSQL 16 schema constraints and checked transaction atomicity under concurrent execution.",
      ],
      result: "The core billing and provisioning pipeline was verified end-to-end against the Daraja sandbox and MikroTik Cloud Hosted Router test instances.",
      scope: "Pre-deployment architecture verified in sandbox and test environments. Production deployment on cloud infrastructure is the next phase. Frixel Connect is Frixel engineering work shown as proof of work. It is not a product offered for sale.",
    },
    stack: ["FastAPI", "Python 3.12", "PostgreSQL 16", "asyncpg", "arq", "Redis", "React 19", "TypeScript", "Docker", "WireGuard", "M-Pesa Daraja", "MikroTik RouterOS REST API"],
    links: [],
  },
  {
    slug: "kukufiti",
    name: "KukuFiti",
    status: "● Live",
    statusTone: "accent",
    deployment: "Render (PaaS) · REST API with OpenAPI documentation",
    tagline: "FastAPI backend and analytics system for poultry operations - enforcing business rules and flock tracking in PostgreSQL.",
    description:
      "Case study: KukuFiti, a live FastAPI and PostgreSQL backend for poultry operations that enforces business rules in the database, built by Frixel's founder.",
    problem:
      "Broiler farming requires tracking flock cycles, mortality, feed usage, and expenses. Manual records make it difficult to connect operational performance with financial results and detect health anomalies before losses occur.",
    solution:
      "A FastAPI backend and analytics system for centralizing flock-cycle records, mortality tracking, feed/expense data, and domain calculations.",
    architecture: {
      intro: [
        "KukuFiti is structured as a modular monolith backend built with FastAPI and PostgreSQL. The application separates business logic into domain modules (flock management, health/mortality tracking, and expenses).",
        "Analytical aggregations are written in raw SQL via asyncpg using Common Table Expressions (CTEs) and window functions. Numbered SQL migrations provide explicit, version-controlled schema evolution.",
        "Biological validity and business rules are enforced directly at the storage layer using PostgreSQL CHECK constraints and triggers.",
      ],
      lanes: [
        { label: "1 · Clients", nodes: [{ title: "Web client", sub: "deployed on Vercel", dashed: true }, { title: "Flutter mobile client", sub: "same REST API", dashed: true }] },
        { label: "2 · Backend (Render)", nodes: [{ title: "FastAPI modular monolith", sub: "flocks · health and mortality · expenses" }, { title: "OpenAPI documentation", sub: "public" }] },
        { label: "3 · Data", nodes: [{ title: "PostgreSQL", sub: "CHECK constraints and triggers" }, { title: "Raw SQL analytics", sub: "CTEs · window functions" }, { title: "Numbered migrations", sub: "explicit schema evolution" }] },
      ],
      caption: "Clients, backend and data. Dashed boxes are separate client applications.",
    },
    decisions: [
      {
        decision: "Raw SQL and Common Table Expressions for analytics",
        why: "FCR calculation and mortality aggregations involve multi-step mathematical calculations over flock lifecycles. Writing these aggregations in raw SQL using CTEs and window functions keeps queries explicit, readable, and performant via asyncpg.",
      },
      {
        decision: "Database-level CHECK constraints for business rules",
        why: "Application validation can be bypassed by direct database operations or refactoring errors. Enforcing domain rules (such as non-negative feed intake, valid dates, and mortality limits) with PostgreSQL CHECK constraints guarantees data integrity at the lowest level.",
      },
      {
        decision: "Modular monolith architecture over microservices",
        why: "Organizing by domain modules within a single codebase avoids the operational overhead of microservices while maintaining clean separation of concerns and unified transactions.",
      },
      {
        decision: "Numbered SQL migrations over automated ORM diffs",
        why: "Explicit numbered SQL files provide auditable, deterministic schema changes that can be code-reviewed and executed consistently across environments.",
      },
    ],
    outcomes: {
      verifiedLabel: "What was verified",
      verified: [
        "OpenAPI Validation: Full endpoint schema compliance verified via interactive FastAPI Swagger documentation.",
        "Query Correctness: Raw SQL CTE aggregations for FCR and cumulative mortality tested against known flock lifecycle datasets to ensure mathematical precision.",
      ],
      result: "The application runs on Render, providing automated FCR calculations, reliable validation against invalid flock data, and an interactive interface for managing poultry production cycles.",
      scope: "The backend REST API is deployed on Render (PaaS) with public OpenAPI documentation; the web client is deployed on Vercel. The system is designed for single-farm broiler lifecycle operations, focusing on core biological and operational metrics rather than automated IoT sensor hardware. KukuFiti was built by Frixel's founder. It is not client work.",
    },
    stack: ["Python", "FastAPI", "PostgreSQL", "asyncpg", "Raw SQL", "Docker", "Render", "Flutter", "React"],
    links: [
      { label: "Live app", href: "https://kukufiti.vercel.app/" },
      { label: "Backend code", href: "https://github.com/fredricknyangau/broiler_management_app_backend" },
    ],
  },
];

export const caseStudyBySlug = (slug: string) => caseStudies.find((c) => c.slug === slug);
