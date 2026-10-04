# System Context Diagram

## Purpose

The System Context diagram establishes the highest-level architectural boundary of Frixel Labs. It defines who interacts with the platform, the primary systems Frixel owns and operates, and the external services and infrastructure upon which Frixel depends.

## Scope

This diagram represents a Level 1 (Context) architectural view.

* **Included:** Primary human actors, core Frixel-owned platform systems, customer/developer entry points, external SaaS integrations, and cloud infrastructure dependencies.
* **Excluded:** Internal module structures, individual classes, low-level network topology, database schemas, and implementation-specific protocols.

## Diagram

```mermaid
%%{init: {
  'theme': 'base',
  'themeVariables': {
    'primaryColor': '#ffffff',
    'primaryTextColor': '#0f172a',
    'primaryBorderColor': '#334155',
    'lineColor': '#475569',
    'secondaryColor': '#f8fafc',
    'tertiaryColor': '#f1f5f9',
    'fontSize': '16px',
    'fontFamily': 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  'flowchart': {
    'curve': 'basis',
    'nodeSpacing': 45,
    'rankSpacing': 45,
    'padding': 15,
    'useMaxWidth': false
  }
}}%%
flowchart TB
    subgraph Root["frixel-labs/ (Repository Root)"]
    subgraph Actors["Primary Actors"]
        Visitor["Visitor<br/>(Public Explorer)"]
        Customer["Customer<br/>(Client / Stakeholder)"]
        Learner["Academy Learner<br/>(Student)"]
        Developer["Developer<br/>(API / Tool Consumer)"]
        TeamMember["Frixel Team Member<br/>(Internal Staff)"]
        Admin["Administrator<br/>(Platform Operator)"]
    end

    subgraph Platform["Frixel Labs Platform Boundary"]
        subgraph UserExperiences["User-Facing Experiences"]
            PublicWeb["Public Web Application<br/>(Next.js)"]
            AcademyExp["Academy Experience<br/>(Education & Learning)"]
            CustomerPortal["Customer Portal<br/>(Near-term / Future)"]
            DeveloperPortal["Developer Portal<br/>(Near-term / Future)"]
        end

        subgraph CorePlatform["Platform Core"]
            PlatformAPI["Platform API<br/>(FastAPI Modular Monolith)"]
        end

        subgraph Persistence["Platform Data"]
            PrimaryDB[("Primary Database<br/>PostgreSQL")]
            ObjectStore[("Object Storage<br/>Documents and Media Assets")]
            CacheStore[("Cache and Ephemeral Store<br/>Redis - Optional")]
        end
    end

    subgraph ExternalServices["External Services & Providers"]
        OAuthProviders["Identity / OAuth Providers<br/>(External Auth)"]
        PaymentProviders["Payment Gateways<br/>(Transactions & Invoicing)"]
        EmailProviders["Email Providers<br/>(Transactional & Marketing)"]
        AnalyticsServices["Analytics Providers<br/>(Product & Usage Telemetry)"]
        AIProviders["AI Providers<br/>(Future Capabilities)"]
        CloudInfra["Cloud Infrastructure<br/>(Managed Compute & Network)"]
    end
  end

    %% Actor Interactions
    Visitor -->|HTTPS Browsing| PublicWeb
    Visitor -->|Explores Courses| AcademyExp
    Customer -->|Manages Engagements| CustomerPortal
    Learner -->|Enrolls and Learns| AcademyExp
    Developer -->|Consults Docs and APIs| DeveloperPortal
    TeamMember -->|Internal Operations| PlatformAPI
    Admin -->|Administrative Control| PlatformAPI

    %% Experience to API Flows
    PublicWeb -->|REST API over HTTPS| PlatformAPI
    AcademyExp -->|REST API over HTTPS| PlatformAPI
    CustomerPortal -.->|REST API over HTTPS| PlatformAPI
    DeveloperPortal -.->|REST API over HTTPS| PlatformAPI

    %% Platform Core to Storage
    PlatformAPI -->|SQL via asyncpg| PrimaryDB
    PlatformAPI -->|Signed URLs and Uploads| ObjectStore
    PlatformAPI -.->|Cache and Ephemeral State| CacheStore

    %% Platform Core to External Providers
    PlatformAPI -->|OAuth Handshake| OAuthProviders
    PlatformAPI -->|Payment Workflows and Webhooks| PaymentProviders
    PlatformAPI -->|Transactional Dispatch| EmailProviders
    PlatformAPI -.->|Inference Adapters| AIProviders
    PublicWeb -->|Telemetry Events| AnalyticsServices
    AcademyExp -->|Telemetry Events| AnalyticsServices
    PlatformAPI -->|Hosted On| CloudInfra
    PublicWeb -->|Hosted On| CloudInfra
    
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Actors to Experiences:** Visitors and learners consume public web and Academy experiences. Customers and developers access dedicated portal surfaces (planned for near-term/future evolution). Internal staff and administrators authenticate directly into platform administrative interfaces.
* **Experiences to Platform API:** All user-facing interfaces connect to the unified FastAPI modular monolith via secure HTTPS and explicit REST API contracts. The frontend never accesses databases or private infrastructure directly.
* **Platform API to Persistence:** The platform API manages transactional state in PostgreSQL (the authoritative system of record), delegates binary document assets to Object Storage, and leverages Redis conditionally for caching and rate limiting.
* **Platform API to External Providers:** Third-party integrations (payments, email, identity, AI) are encapsulated behind adapter boundaries in the platform infrastructure layer.

## Architectural Notes

* **Platform, Not Website:** Frixel Labs is modeled as an integrated software platform. The web application is an interface into the ecosystem rather than the system itself.
* **Current vs. Future State:** Customer Portal and Developer Portal represent planned near-term and future capabilities. They are represented within the platform boundary to establish clear ownership without requiring separate physical deployments today.
* **Boundary Isolation:** External providers are treated as untrusted dependencies outside Frixel's boundary. Failure in an external service (e.g., analytics or email) must degrade gracefully without halting transactional database operations.

## Related Architecture

* `../01-architecture-overview.md`
* `../02-system-context.md`
* `../03-architecture-principles.md`
