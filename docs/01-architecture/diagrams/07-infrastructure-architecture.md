# Infrastructure Architecture Diagram

## Purpose

The Infrastructure Architecture diagram illustrates the physical deployment topology, network boundaries, compute runtimes, and hosting platforms supporting Frixel Labs. It defines how internet traffic reaches application runtimes, how private backend resources are isolated, and how environments (development, staging, production) are separated.

## Scope

This diagram represents a Level 4 (Deployment / Infrastructure) architectural view.

* **Included:** Public ingress (DNS, TLS, CDN), containerized compute runtimes (Next.js web, FastAPI API, background workers), private network boundaries, managed database (PostgreSQL), managed cache (Redis), object storage, external third-party SaaS providers, and CI/CD promotion pipelines.
* **Excluded:** Internal application code paths, class hierarchies, and unestablished infrastructure orchestrators (such as Kubernetes or service meshes).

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
    subgraph Ingress["Public Ingress & Edge Layer"]
        PublicDNS["Managed DNS<br/>(Domain Routing)"]
        EdgeCDN["CDN / TLS Termination<br/>(DDoS Protection, Static Asset Caching)"]
    end

    subgraph PublicSubnet["Public Ingress Network Zone"]
        ReverseProxy["Reverse Proxy / Load Balancer<br/>(HTTPS Ingress Routing)"]
    end

    subgraph ComputeZone["Application Compute Workloads (Containerized Runtimes)"]
        WebRuntime["Next.js Web Container<br/>(frixel-web:git-sha)"]
        APIRuntime["FastAPI Platform API Container<br/>(frixel-api:git-sha)"]
        WorkerRuntime["Background Worker Container<br/>(frixel-worker:git-sha - Near-Term)"]
    end

    subgraph PrivateDataZone["Private Network Boundary (VPC / Isolated Network)"]
        ManagedDB[("Managed PostgreSQL<br/>Authoritative Database")]
        AutomatedBackups[("Automated Backups<br/>Point-in-Time Recovery and Retention")]
        ManagedRedis[("Managed Redis<br/>Ephemeral Cache and Rate Limiting")]
        ObjectStore[("Managed Object Storage<br/>Private Document and Asset Buckets")]
        TaskQueue["Task Queue<br/>(Near-Term Workload Backlog)"]
    end

    subgraph ExternalProviders["External Third-Party SaaS"]
        OAuthSaaS["OAuth / Identity Providers"]
        PaymentSaaS["Payment Gateways"]
        EmailSaaS["Email Dispatch Service"]
        AnalyticsSaaS["Analytics Platform"]
        AISaaS["AI API Providers (Future)"]
    end

    subgraph Environments["Environment Lifecycle"]
        DevEnv["Development<br/>(Docker Compose Local)"]
        StagingEnv["Staging<br/>(Integration & Release Validation)"]
        ProdEnv["Production<br/>(Isolated Infrastructure)"]
    end

    %% Ingress Traffic Flow
    PublicDNS --> EdgeCDN
    EdgeCDN -->|HTTPS Traffic| ReverseProxy
    ReverseProxy -->|Web Traffic| WebRuntime
    ReverseProxy -->|API Ingress Traffic| APIRuntime

    %% Web to API
    WebRuntime -->|Internal REST Calls over HTTPS| APIRuntime

    %% API to Private Infrastructure
    APIRuntime -->|Port 5432 asyncpg| ManagedDB
    APIRuntime -.->|Port 6379 RESP| ManagedRedis
    APIRuntime -->|Signed URLs via S3 API| ObjectStore
    APIRuntime -.->|Enqueues Tasks| TaskQueue

    %% Worker Processing
    TaskQueue -.-> WorkerRuntime
    WorkerRuntime --> ManagedDB
    WorkerRuntime --> EmailSaaS

    %% DB Backups
    ManagedDB -->|Automated Snapshots| AutomatedBackups

    %% Outbound Integrations to SaaS Providers
    APIRuntime -->|Outbound HTTPS| OAuthSaaS
    APIRuntime -->|Outbound HTTPS| PaymentSaaS
    APIRuntime -->|Outbound HTTPS| EmailSaaS
    APIRuntime -.->|Outbound HTTPS| AISaaS
    EdgeCDN -->|Client Telemetry| AnalyticsSaaS

    %% Environment Promotion
    DevEnv -->|GitHub Actions CI| StagingEnv
    StagingEnv -->|Automated Verification and Release| ProdEnv
    end
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Edge to Compute:** Client requests resolve through managed DNS and enter through the CDN / TLS edge layer. Static assets are served from the CDN cache; dynamic traffic is routed to the reverse proxy.
* **Separation of Compute Runtimes:** The Next.js web application and the FastAPI platform API run in dedicated containerized instances, built from immutable versioned images (`git-sha`).
* **Private Network Isolation:** Managed PostgreSQL and Redis reside within a strictly private network boundary. They are not exposed to the public internet and accept connections only from authenticated application compute containers.
* **Near-Term Asynchronous Workloads:** Background task execution (e.g., transactional emails, heavy document processing) is decoupled from the HTTP API path using task queues and independent worker containers.
* **Environment Isolation:** Development (local Docker Compose), Staging, and Production maintain separate databases, credentials, storage buckets, and secrets. Production credentials are never reused in lower environments.

## Architectural Notes

* **Deliberate Avoidance of Kubernetes:** In accordance with architecture principles ("Simplicity Before Scale"), Kubernetes is intentionally omitted at this stage. Managed container runtimes and application platforms provide sufficient resilience and horizontal scalability without cluster orchestration overhead.
* **Managed Services First:** Frixel favors managed infrastructure for databases, backups, and edge routing to minimize operational maintenance burden and maximize reliability.
* **Stateless Application Servers:** The API runtime is stateless. Application scaling is achieved horizontally by adding container instances behind the load balancer, while durable state is retained in managed PostgreSQL and Object Storage.

## Related Architecture

* `../01-architecture-overview.md`
* `../03-architecture-principles.md`
* `../09-infrastructure-architecture.md`
* `../10-security-architecture.md`
