# Observability Architecture Diagram

## Purpose

The Observability Architecture diagram illustrates the end-to-end telemetry lifecycle across Frixel Labs systems. It visualizes how logs, metrics, traces, and health signals originate from application components, traverse correlation pipelines, persist in specialized telemetry stores, and power operational dashboards, actionable alerting, and incident investigations.

## Scope

This diagram represents a Level 4 (Observability / Operational Signals) architectural view.

* **Included:** Telemetry producers (Next.js frontend, FastAPI API, PostgreSQL, Redis, external adapters), request correlation via `X-Request-ID`, telemetry transport, telemetry storage repositories, operational dashboards (RED method, resource health), alerting channels, and incident response workflows.
* **Excluded:** Business reporting queries, low-level telemetry library code, and vendor-specific UI screen implementations.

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
    subgraph Producers["1. Telemetry Producers (System Signals)"]
        subgraph WebSignals["Frontend Telemetry (apps/web)"]
            ClientErrors["Client Unhandled Errors"]
            WebVitals["Web Vitals & Performance"]
            NavEvents["Route Navigation Events"]
        end

        subgraph APISignals["Backend Telemetry (apps/api)"]
            StructuredLogs["Structured JSON Application Logs"]
            REDMetrics["RED Metrics<br/>(Rate, Errors, Duration)"]
            APIExceptions["Unhandled API Exceptions & 5xx"]
            HealthProbes["Health Endpoints<br/>(/health/live, /health/ready)"]
        end

        subgraph InfraSignals["Infrastructure & Persistence Telemetry"]
            DBMetrics["PostgreSQL Metrics<br/>(Connection Pool, Query Duration, Locks)"]
            CacheMetrics["Redis Metrics<br/>(Hit/Miss Ratio, Memory, Connections)"]
            EdgeMetrics["CDN & Ingress Metrics<br/>(Status Codes, Edge Latency, TLS)"]
            ProviderMetrics["External Provider Telemetry<br/>(Latency, Timeout Rate, Provider Errors)"]
            WorkerMetrics["Worker Telemetry<br/>(Job Backlog, Retry Counts, Failures)"]
        end
    end

    subgraph Correlation["2. Request Correlation & Context Pipeline"]
        RequestID["Correlation Identifier (X-Request-ID / trace_id)<br/>Propagated: Client → Web → API → Repositories → Providers"]
    end

    subgraph CollectionStorage["3. Telemetry Ingestion & Storage"]
        LogStore[("Centralized Log Repository<br/>Structured JSON Logs and Events")]
        MetricStore[("Time-Series Metric Store<br/>Bounded Cardinality Metrics")]
        ErrorTracker[("Error Tracking System<br/>Stack Traces and Execution Context")]
        AuditStore[("Audit Event Store<br/>Append-Only DB Table in PostgreSQL")]
    end

    subgraph OperationalLayer["4. Visualization, Alerting & Operations"]
        subgraph Dashboards["Operational Dashboards"]
            ServiceHealth["Service Health & RED Dashboards<br/>(Traffic, Error Rates, P95 Latency)"]
            InfraHealth["Resource Saturation Dashboards<br/>(CPU, Memory, DB Pool Saturation)"]
        end

        subgraph Alerting["Alerting & Notification Engine"]
            CriticalAlerts["Critical Alerts (P1 / P2)<br/>(Immediate Page: 5xx Spike, DB Outage)"]
            WarningAlerts["Warning Alerts (P3 / P4)<br/>(Degraded Performance, Elevated Latency)"]
        end

        subgraph IncidentResponse["Incident Response & Post-Mortem"]
            Investigation["On-Call Triage & Root-Cause Diagnosis"]
            PostMortem["Post-Incident Review & Remediation"]
        end
    end

    %% Signal Propagation to Correlation Pipeline
    ClientErrors --> RequestID
    StructuredLogs --> RequestID
    REDMetrics --> RequestID
    APIExceptions --> RequestID
    ProviderMetrics --> RequestID

    %% Pipeline to Storage
    RequestID --> LogStore
    RequestID --> MetricStore
    RequestID --> ErrorTracker
    StructuredLogs -->|Security and Administrative Events| AuditStore
    DBMetrics --> MetricStore
    CacheMetrics --> MetricStore
    EdgeMetrics --> MetricStore
    WorkerMetrics --> MetricStore
    WebVitals --> MetricStore

    %% Storage to Operational Views
    LogStore --> ServiceHealth
    MetricStore --> ServiceHealth
    MetricStore --> InfraHealth
    ErrorTracker --> ServiceHealth

    %% Storage to Alerting Engine (Concrete Nodes)
    MetricStore -->|Severe Outage Threshold| CriticalAlerts
    MetricStore -->|Degraded Latency Threshold| WarningAlerts
    ErrorTracker -->|High-Frequency Error Spike| CriticalAlerts
    HealthProbes -->|Readiness Failure| CriticalAlerts

    %% Alerts to Incident Handling
    CriticalAlerts --> Investigation
    WarningAlerts --> Investigation
    Investigation --> PostMortem
    end
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Unified Request Correlation:** Every incoming request receives an `X-Request-ID` at the edge or API router. This identifier is injected into every structured log line, error context, database execution log, and external provider call, enabling end-to-end tracing across boundaries without requiring a heavy distributed tracing mesh on day one.
* **The RED Method:** Backend service monitoring centers around Rate (requests per second), Errors (HTTP 4xx/5xx failure rates), and Duration (P50, P95, P99 response latencies).
* **Separation of Signals:**
  * **Logs:** Answer *what happened* in structured JSON format with safe context (no credentials or unredacted PII).
  * **Metrics:** Answer *how much and how fast* using bounded-cardinality time-series data.
  * **Errors:** Capture detailed stack traces and environmental snapshots for immediate debugging.
  * **Audit Events:** Store persistent, append-only historical records of sensitive business operations in PostgreSQL.
* **Actionable Alerting:** Alerts trigger on actionable symptoms (elevated error rates, database connection exhaustion, readiness probe failures) rather than superficial noise, preventing engineer alert fatigue.

## Architectural Notes

* **Instrument Before Optimizing:** Telemetry is implemented during initial feature construction to provide empirical evidence for capacity planning and performance optimization.
* **Graceful Telemetry Degradation:** The observability infrastructure is strictly decoupled from core request processing. An outage or delay in the telemetry ingestion backend will not block user transactions or bring down the API.
* **Proportional Complexity:** Initial monitoring utilizes structured logging, health checks, and essential metrics. Distributed tracing tools (e.g., OpenTelemetry) remain an evolution path for when multi-service or asynchronous queue complexity justifies them.

## Related Architecture

* `../01-architecture-overview.md`
* `../03-architecture-principles.md`
* `../06-backend-architecture.md`
* `../11-observability-architecture.md`
