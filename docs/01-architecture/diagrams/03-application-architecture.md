# Application Architecture Diagram

## Purpose

The Application Architecture diagram illustrates the high-level composition of Frixel Labs applications, the modular organization of domain capabilities within the platform API, and the communication pathways (synchronous calls and asynchronous domain events) connecting them.

## Scope

This diagram represents a Level 2 (Application / Container) architectural view.

* **Included:** Primary client applications (`apps/web`), core platform API (`apps/api`), internal business domains (`Identity`, `Academy`, `Consulting`, `Projects`, `Content`), cross-cutting event consumers (`Communications`, `Analytics`), and supporting platform infrastructure adapters.
* **Excluded:** Internal file hierarchies, class definitions, low-level HTTP handler mechanics, database table schemas, and physical server infrastructure.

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
    subgraph ClientLayer["Frontend Application"]
        WebApp["Next.js Web Application<br/>(apps/web)<br/>Public Web · Academy · Portals"]
    end

    subgraph PlatformApp["FastAPI Platform API (apps/api - Modular Monolith)"]
        subgraph APIGateway["Interface Layer"]
            APIRouter["API Router & Auth Middleware<br/>(/api/v1/...)"]
        end

        subgraph CoreDomains["Business Domain Modules"]
            IdentityDomain["Identity Module<br/>(Authentication, Users, Orgs, Permissions)"]
            AcademyDomain["Academy Module<br/>(Courses, Lessons, Enrollments, Progress)"]
            ConsultingDomain["Consulting Module<br/>(Leads, Inquiries, Engagements, Proposals)"]
            ProjectsDomain["Projects Module<br/>(Deliverables, Project Lifecycle, Access)"]
            ContentDomain["Content Module<br/>(Articles, Categories, Publishing Lifecycle)"]
        end

        subgraph EventConsumers["Cross-Cutting Event Consumers"]
            CommunicationsDomain["Communications Module<br/>(Notifications, Newsletters, Email Coordination)"]
            AnalyticsDomain["Analytics Module<br/>(Product Metrics, Event Telemetry, Reporting)"]
        end

        subgraph EventBus["Internal Application Event Dispatcher"]
            AppEvents["Domain / Application Events<br/>(LearnerEnrolled, ConsultationRequested, CoursePublished)"]
        end

        subgraph InfraAdapters["Platform Infrastructure Layer"]
            RepoAdapter["Persistence Layer<br/>(asyncpg Repositories)"]
            CacheAdapter["Caching & Rate Limiting<br/>(Redis Client - Optional)"]
            ProviderAdapters["External Provider Adapters<br/>(Email, Payments, OAuth, AI)"]
        end
    end

    subgraph DataLayer["Persistence & External Services"]
        PostgresDB[("PostgreSQL<br/>Transactional System of Record")]
        RedisStore[("Redis<br/>Ephemeral Cache")]
        ExternalAPIs["External SaaS APIs<br/>(Payments, Email, Auth)"]
    end

    %% Client to API
    WebApp -->|HTTPS REST API Contracts| APIRouter

    %% API Router dispatch to domains
    APIRouter --> IdentityDomain
    APIRouter --> AcademyDomain
    APIRouter --> ConsultingDomain
    APIRouter --> ProjectsDomain
    APIRouter --> ContentDomain

    %% Domain dependencies on Identity (Platform Foundation)
    AcademyDomain -->|Reads Auth Context| IdentityDomain
    ConsultingDomain -->|Reads Org and User Info| IdentityDomain
    ProjectsDomain -->|Reads Access Policies| IdentityDomain
    ContentDomain -->|Validates Author Context| IdentityDomain

    %% Domain Interaction via Events
    AcademyDomain -->|Emits Events| AppEvents
    ConsultingDomain -->|Emits Events| AppEvents
    ProjectsDomain -->|Emits Events| AppEvents
    ContentDomain -->|Emits Events| AppEvents

    AppEvents -.->|Consumes| CommunicationsDomain
    AppEvents -.->|Consumes| AnalyticsDomain

    %% Domain Modules to Infrastructure Adapters (Concrete Nodes)
    IdentityDomain --> RepoAdapter
    AcademyDomain --> RepoAdapter
    ConsultingDomain --> RepoAdapter
    ProjectsDomain --> RepoAdapter
    ContentDomain --> RepoAdapter
    IdentityDomain -.-> CacheAdapter
    ConsultingDomain --> ProviderAdapters
    CommunicationsDomain --> ProviderAdapters

    %% Adapters to Physical Storage & Services
    RepoAdapter -->|SQL via asyncpg| PostgresDB
    CacheAdapter -.->|Key-Value Ops| RedisStore
    ProviderAdapters -->|HTTP Client SDKs| ExternalAPIs
    end
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Frontend to Backend:** The Next.js application interacts with the backend exclusively through explicit `/api/v1/` REST endpoints.
* **Identity as a Foundation:** The `Identity` module acts as a foundational capability. Business domains (`Academy`, `Consulting`, `Projects`, `Content`) query the public interface of `Identity` to resolve principal identity, organization membership, and permission context. The reverse dependency is strictly prohibited.
* **Event-Driven Integration:** Cross-domain effects that do not require transactional atomicity (such as dispatching notification emails or recording analytics upon course enrollment) flow asynchronously through the application event dispatcher to `Communications` and `Analytics`.
* **Infrastructure Separation:** All domains interface with persistence and external services through adapter interfaces, keeping domain workflows independent of database and vendor details.

## Architectural Notes

* **Modular Monolith, Not Microservices:** All backend domains execute within a single FastAPI runtime while enforcing explicit module boundaries. This avoids distributed transaction overhead, service discovery complexity, and network latency while maintaining clean separation of concerns.
* **Synchronous vs. Asynchronous Workflows:** Invocations requiring immediate consistency (e.g., verifying user credentials or validating course enrollment eligibility) are synchronous. Secondary effects (e.g., welcome emails, metric tracking) are decoupled via events.
* **Future Extraction Readiness:** Because modules communicate through explicit public interfaces and domain events, any module exhibiting independent scaling or deployment pressure can be extracted into an independent service without restructuring other domains.

## Related Architecture

* `../01-architecture-overview.md`
* `../05-application-architecture.md`
* `../06-backend-architecture.md`
