# Backend Architecture Diagram

## Purpose

The Backend Architecture diagram details the internal layering, request lifecycle, dependency inversion, and persistence patterns within the NestJS Platform API (`apps/api`). It illustrates how requests traverse from HTTP transport down to PostgreSQL while strictly isolating core business logic from framework and infrastructure concerns.

## Scope

This diagram represents a Level 3 (Component) architectural view of the backend system.

* **Included:** Request lifecycle, Interface Layer (controllers, DTOs, guards), Application Layer (commands, queries, use cases, transactions), Domain Layer (entities, value objects, rules, domain events), Infrastructure Layer (repositories over Prisma, Redis where justified, provider adapters), and the primary PostgreSQL database.
* **Excluded:** Frontend browser logic, frontend UI rendering, physical hardware topology, and internal mechanics of third-party SaaS vendors.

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
    Client["Client / Frontend<br/>(HTTPS / REST Request)"]

    subgraph BackendApp["NestJS Platform API (apps/api - Modular Monolith)"]
        subgraph InterfaceLayer["1. Interface Layer (Transport & Contracts)"]
            Router["NestJS Controllers<br/>(/api/v1/...)"]
            RequestSchema["Request DTOs<br/>(class-validator + ValidationPipe)"]
            AuthContext["Authentication & Authorization Context<br/>(Nest Guards: SessionGuard, RolesGuard, CSRF)"]
            ResponseSchema["Response Schemas<br/>(Data Serialization)"]
            ErrorHandler["API Error & Exception Handlers<br/>(HTTP Status Codes)"]
        end

        subgraph ApplicationLayer["2. Application Layer (Use Cases & Workflows)"]
            UseCases["Application Use Cases<br/>(Commands & Queries)"]
            TxBoundary["Transaction Boundary<br/>(Unit of Work / Commit & Rollback)"]
            EventDispatcher["Application Event Dispatcher<br/>(Internal Events)"]
        end

        subgraph DomainLayer["3. Domain Layer (Pure Business Core)"]
            Entities["Domain Entities & Aggregates<br/>(Core Business Models)"]
            ValueObjects["Value Objects<br/>(Immutable Domain Concepts)"]
            Invariants["Domain Rules & Invariants<br/>(State Transitions)"]
            DomainServices["Domain Services<br/>(Multi-Entity Business Logic)"]
            DomainEvents["Domain Events<br/>(Business Occurrences)"]
        end

        subgraph InfrastructureLayer["4. Infrastructure Layer (Technical Adapters)"]
            Repositories["Domain Repositories<br/>(Prisma + parameterised raw SQL)"]
            ConnectionPool["Database Connection Pool<br/>(node-postgres via @prisma/adapter-pg)"]
            CacheAdapter["Cache / Ephemeral Adapter<br/>(Redis Client - Optional)"]
            ProviderAdapters["External Provider Adapters<br/>(Email, Payment, OAuth, AI)"]
        end
    end

    subgraph AsyncProcessing["Asynchronous Processing (Near-Term / Workload-Driven)"]
        Queue["Background Queue<br/>(Task Backlog)"]
        Worker["Background Worker Process<br/>(Email Dispatch, Document Processing)"]
    end

    subgraph ExternalBoundary["Data Stores & External Services"]
        PostgresDB[("Primary Database<br/>PostgreSQL - System of Record")]
        RedisStore[("Cache Store<br/>Redis - Ephemeral")]
        ObjectStore[("Object Storage<br/>Files and Blobs")]
        ExternalAPIs["External SaaS APIs<br/>(Email, Payments, OAuth)"]
    end

    %% Request Processing Flow
    Client -->|HTTP Request| Router
    Router --> RequestSchema
    Router --> AuthContext
    AuthContext --> UseCases

    %% Application Layer Execution
    UseCases --> TxBoundary
    UseCases --> DomainServices
    UseCases --> Entities
    UseCases --> Repositories
    UseCases --> EventDispatcher

    %% Domain Layer Interactions
    Entities --> Invariants
    Entities --> ValueObjects
    Entities --> DomainEvents

    %% Dependency Direction (Clean Architecture Rule: Domain has no outbound dependencies)
    Repositories -.->|Implements Interface Defined by| DomainServices
    ProviderAdapters -.->|Implements Interface Defined by| UseCases

    %% Infrastructure to Data Stores
    Repositories --> ConnectionPool
    ConnectionPool -->|Async SQL Queries| PostgresDB
    CacheAdapter -.->|Key-Value Ops| RedisStore
    ProviderAdapters -->|Signed Uploads and URLs| ObjectStore
    ProviderAdapters -->|HTTPS Requests| ExternalAPIs

    %% Event Handlers / Async Dispatch
    EventDispatcher -.->|Enqueue Deferred Work| Queue
    Queue --> Worker
    Worker --> ProviderAdapters
    Worker --> Repositories

    %% Response Flow
    UseCases --> ResponseSchema
    ResponseSchema --> Router
    Router -->|HTTP JSON Response| Client
    ErrorHandler -.->|Safe Error Response| Client
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Clean Architecture Dependency Direction:** Dependencies point inward toward the Domain Layer. The `Domain Layer` has zero dependencies on NestJS, Prisma, Redis, or external SDKs. The `Infrastructure Layer` implements repository and provider interfaces declared by the application and domain layers.
* **Request Lifecycle:** Incoming HTTP requests enter through thin NestJS controllers, are validated against class-validator DTOs by the global `ValidationPipe`, and receive security context from guards. Controllers immediately delegate execution to application services (use cases).
* **Transaction Management:** Transaction boundaries are owned by the `Application Layer` (use cases), not by individual repository queries. This guarantees that multi-step domain operations commit or roll back atomically.
* **Persistence via Prisma:** Data persistence uses Prisma Client inside domain-specific repositories, with parameterised `$queryRaw`/`$executeRaw` where correctness needs explicit SQL (row locks, CHECK-dependent writes). Generic repository anti-patterns are deliberately avoided ([ADR-0012](../../02-adr/0012-data-access-prisma.md)).

## Architectural Notes

* **Stateless API Runtime:** The NestJS application maintains no persistent business state in memory, allowing horizontal scaling behind a reverse proxy or load balancer.
* **Redis as Supporting Infrastructure:** Redis is strictly optional and non-authoritative. It is used exclusively for performance caching, rate limiting, and short-lived coordination. Cache misses or outages degrade to PostgreSQL without halting operations.
* **Decoupled Background Processing:** Tasks that do not require synchronous client waiting (such as batch notifications, document rendering, and external provider reconciliation) are dispatched asynchronously to background worker processes via queues.

## Related Architecture

* `../05-application-architecture.md`
* `../06-backend-architecture.md`
* `../08-data-architecture.md`
* `../10-security-architecture.md`
