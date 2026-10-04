# Security Architecture Diagram

## Purpose

The Security Architecture diagram illustrates the security zones, trust boundaries, defense-in-depth controls, authentication/authorization checkpoints, and data protection mechanisms across Frixel Labs. It defines how untrusted external requests are systematically validated, authenticated, and authorized before touching persistent business data.

## Scope

This diagram represents a Level 4 (Security / Trust Boundaries) architectural view.

* **Included:** Primary security zones (Zone 1 Public, Zone 2 Authenticated Client, Zone 3 Application Logic, Zone 4 Private Data, Zone 5 External Integrations), TLS encryption, edge protections, authentication verification, role/tenant authorization, secrets injection, and append-only audit logging.
* **Excluded:** Low-level cryptographic cipher suites, exhaustive lists of individual CVE rules, and specific IAM policy JSON strings.

## Diagram

```mermaid
%%{init: {
  "theme": "base",
  "themeVariables": {
    "primaryColor": "#ffffff",
    "primaryTextColor": "#0f172a",
    "primaryBorderColor": "#334155",
    "lineColor": "#475569",
    "secondaryColor": "#f8fafc",
    "tertiaryColor": "#f1f5f9",
    "fontSize": "16px",
    "fontFamily": "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  },
  "flowchart": {
    "curve": "basis",
    "nodeSpacing": 45,
    "rankSpacing": 45,
    "padding": 15,
    "useMaxWidth": false
  }
}}%%
flowchart TB
    subgraph Root["frixel-labs/ (Repository Root)"]
    subgraph Zone1["Zone 1: Public / Untrusted Boundary"]
        InternetClient["Internet Client / Browser<br/>(Untrusted Origin)"]
        EdgeProtection["Edge Defense & TLS<br/>(DDoS Mitigation, HTTPS Enforcement, Strict Transport Security)"]
    end

    subgraph Zone2["Zone 2: Transport & Ingress Protection"]
        IngressFilters["Ingress Security Controls<br/>(CORS Allowlists, Rate Limiting, Size Limits, Cookie Security)"]
    end

    subgraph Zone3["Zone 3: Trusted Application Runtime Boundary"]
        subgraph AppSecurity["Application-Level Defense in Depth"]
            InputValidation["Input Validation Barrier<br/>(Pydantic Schema Enforcement, Sanitization)"]
            AuthCheckpoint["Authentication Checkpoint<br/>(Verify Credentials, Session / Token Extraction)"]
            TenantContext["Tenant & Context Resolver<br/>(Extract Organization Context, Reject Untrusted Tenant IDs)"]
            AuthzPolicy["Authorization Engine<br/>(Server-side RBAC, Resource Ownership Checks)"]
            DomainLogic["Protected Business Logic<br/>(Application Use Cases & Domain Invariants)"]
        end

        subgraph SecretsZone["Configuration & Secrets Boundary"]
            SecretManager["Environment Secret Injection<br/>(DATABASE_URL, API Keys - Never in Git)"]
        end
    end

    subgraph Zone4["Zone 4: Data Layer / Private Network (Highest Trust)"]
        DataControls["Data Access Security<br/>(Parameterized SQL via asyncpg, Least-Privilege DB Roles)"]
        PostgresDB[("PostgreSQL Database<br/>Encrypted at Rest, Private Network, Optional RLS")]
        AuditLog[("Audit Event Store<br/>Append-Only Security Log")]
        EncryptedBackups[("Encrypted Backups<br/>Isolated Storage and Key Separation")]
    end

    subgraph Zone5["Zone 5: External Third-Party Boundaries"]
        WebhookHandler["Webhook Security Checkpoint<br/>(Signature Verification, Replay Window Check, Idempotency)"]
        ProviderAdapter["Isolated Provider Adapters<br/>(Outbound TLS, Encrypted Tokens, Credential Isolation)"]
        ExternalServices["External SaaS Providers<br/>(Payments, Email, OAuth)"]
    end

    %% Flow through Trust Boundaries
    InternetClient -->|Untrusted HTTP Traffic| EdgeProtection
    EdgeProtection -->|Enforced HTTPS| IngressFilters
    IngressFilters -->|Validated Transport| InputValidation

    InputValidation -->|Schema-Valid Request| AuthCheckpoint
    AuthCheckpoint -->|Authenticated Principal| TenantContext
    TenantContext -->|Tenant-Scoped Context| AuthzPolicy
    AuthzPolicy -->|Authorized Operation| DomainLogic

    %% Domain Logic to Data Layer
    DomainLogic -->|Execute Domain Actions| DataControls
    DataControls -->|Parameterized Queries| PostgresDB
    DomainLogic -->|Emit Security and Operational Events| AuditLog
    PostgresDB -->|Scheduled Encrypted Dumps| EncryptedBackups

    %% Secrets Injection (Concrete Protected Targets)
    SecretManager -.->|Injects Runtime App Secrets| DomainLogic
    SecretManager -.->|Injects Signing and Token Keys| AuthCheckpoint
    SecretManager -.->|Injects DB Credentials| DataControls

    %% External Provider Security
    DomainLogic -->|Outbound Integration| ProviderAdapter
    ProviderAdapter -->|Encrypted HTTPS Requests| ExternalServices
    ExternalServices -->|Inbound Webhooks| WebhookHandler
    WebhookHandler -->|Verified and Deduplicated Event| DomainLogic
    end
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Multi-Layer Defense in Depth:** Incoming traffic must pass five sequential security barriers before reaching business state: edge TLS enforcement → ingress rate limiting and CORS validation → Pydantic schema validation → server-side authentication → role-based and organization-scoped authorization.
* **Backend as Absolute Authority:** Frontend authentication states are treated purely as presentation helpers. All authorization decisions, resource ownership checks, and data mutations are strictly evaluated and enforced server-side.
* **Tenant Isolation:** In multi-tenant contexts (such as organization accounts and client projects), tenant boundaries are established from verified session context rather than untrusted client-supplied parameters.
* **Data Access Discipline:** The database is protected by private networking, least-privilege credentials, and parameterized SQL queries via `asyncpg`, eliminating SQL injection risks.
* **Webhook Security:** Webhooks from payment and SaaS providers are treated as untrusted inputs until cryptographic signatures are verified, replay windows are checked, and deduplication confirms idempotency.

## Architectural Notes

* **Security as an Architectural Invariant:** Security controls exist at the boundaries between layers rather than as disconnected operational patches.
* **Secrets Separation:** Secrets (database connection strings, signing keys, webhook secrets) are injected exclusively through the runtime environment. No credentials or tokens are ever committed to version control or included in frontend client bundles.
* **Auditability:** Security-sensitive events (authentication failures, permission changes, administrative actions, tenant access) are recorded to an append-only audit trail in PostgreSQL, separated from ordinary diagnostic debug logs.

## Related Architecture

* `../02-system-context.md`
* `../03-architecture-principles.md`
* `../06-backend-architecture.md`
* `../08-data-architecture.md`
* `../10-security-architecture.md`
