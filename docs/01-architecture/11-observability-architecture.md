# Observability Architecture

**Path:** `docs/01-architecture/11-observability-architecture.md`
**Status:** Active
**Scope:** Frixel Labs platform, applications, and infrastructure
**Audience:** Engineering, infrastructure, product, and technical leadership

---

## 1. Purpose

This document defines the observability architecture for Frixel Labs systems.

Observability exists to make system behavior understandable from externally visible signals.

The architecture must allow engineers to answer questions such as:

* Is the system healthy?
* What is failing?
* Who is affected?
* When did the problem begin?
* What changed?
* Which dependency is responsible?
* Is the problem application, database, infrastructure, or external-provider related?
* How quickly is the system recovering?
* Are users experiencing degraded behavior?

Observability is therefore part of the architecture rather than an operational afterthought.

---

# 2. Observability Objectives

The observability system must provide:

1. Reliable service health visibility.
2. Structured application logs.
3. Metrics for system behavior and capacity.
4. Distributed request tracing where complexity justifies it.
5. Error visibility.
6. Dependency visibility.
7. Security-relevant telemetry.
8. Deployment visibility.
9. Database visibility.
10. Operational dashboards and alerts.
11. Cost-aware telemetry retention.
12. Sufficient historical information for incident investigation.

The architecture follows:

> **Observe meaningful system behavior, correlate signals, alert on actionable conditions, and avoid collecting telemetry that nobody can use.**

---

# 3. Observability Model

The architecture uses three primary telemetry signals:

```text
                Observability
                     |
       +-------------+-------------+
       |             |             |
      Logs         Metrics       Traces
       |             |             |
   Events/details  Behavior      Request flow
```

These signals answer different questions.

| Signal  | Primary purpose                           |
| ------- | ----------------------------------------- |
| Logs    | What happened?                            |
| Metrics | How much/how often?                       |
| Traces  | Where did the request spend time or fail? |

They should be correlated through common identifiers.

---

# 4. Observability Principles

## 4.1 Instrument Before Optimizing

Instrumentation should provide evidence before performance or capacity decisions are made.

Do not introduce infrastructure because a system "might" need it.

---

## 4.2 Structured Over Free-Form

Application logs should be structured.

Preferred:

```json
{
  "level": "INFO",
  "event": "request.completed",
  "request_id": "...",
  "method": "GET",
  "path": "/api/v1/users",
  "status_code": 200,
  "duration_ms": 42
}
```

over:

```text
GET /api/v1/users completed successfully in 42ms
```

Structured telemetry is easier to search, aggregate, and analyze.

---

## 4.3 Correlation Across Boundaries

A request should be traceable across relevant application boundaries.

Example:

```text
Browser
  ↓
Request ID
  ↓
Next.js
  ↓
FastAPI
  ↓
Use Case
  ↓
Repository
  ↓
PostgreSQL
  ↓
External Provider
```

A correlation identifier allows logs and traces from the same operation to be associated.

---

## 4.4 Alerts Must Be Actionable

An alert should answer:

> **What is wrong, how serious is it, and what action should the engineer take?**

Avoid alerts that fire frequently without requiring intervention.

Alert fatigue reduces the value of the entire monitoring system.

---

# 5. Observability Architecture

The conceptual architecture is:

```text
                    Applications
                         |
             +-----------+-----------+
             |                       |
          Frontend                 Backend
             |                       |
             +-----------+-----------+
                         |
                   Telemetry SDK
                         |
          +--------------+--------------+
          |              |              |
         Logs          Metrics        Traces
          |              |              |
          +--------------+--------------+
                         |
                  Telemetry Backend
                         |
          +--------------+--------------+
          |              |              |
      Dashboards       Alerts       Investigation
```

Infrastructure and managed services contribute additional telemetry:

```text
FastAPI ───────────────┐
Next.js ───────────────┤
PostgreSQL ────────────┤
Redis ─────────────────┤
Object Storage ────────┤
Load Balancer / CDN ───┤
CI/CD ─────────────────┘
              ↓
        Observability
```

The exact telemetry backend is an implementation decision and should remain replaceable.

---

# 6. Health Checks

Health checks provide a minimal machine-readable representation of service health.

The backend should distinguish between:

### Liveness

Answers:

> Is the process alive?

Example:

```text
GET /health/live
```

A liveness failure generally means the process should be restarted.

### Readiness

Answers:

> Is the service ready to receive traffic?

Example:

```text
GET /health/ready
```

Readiness may include dependencies that are required for normal operation.

The distinction prevents dependency failure from automatically being interpreted as process failure.

---

# 7. Application Logging

Logs should represent meaningful application events.

Important event categories include:

* request received/completed
* authentication success/failure
* authorization failure
* business operation completed
* validation failure
* external provider request/failure
* database failure
* background job lifecycle
* webhook processing
* deployment/version information
* security events

Logs should not attempt to duplicate every line of application execution.

---

# 8. Log Levels

A standard log-level strategy should be used.

| Level    | Meaning                                           |
| -------- | ------------------------------------------------- |
| DEBUG    | Detailed development diagnostics                  |
| INFO     | Normal significant application events             |
| WARNING  | Unexpected condition that does not stop operation |
| ERROR    | Operation failed                                  |
| CRITICAL | Severe failure requiring immediate attention      |

Production logging should avoid excessive DEBUG output.

---

# 9. Log Schema

A common structured log schema should include, where applicable:

```text
timestamp
level
service
environment
version
event
request_id
trace_id
user_id
organization_id
resource_type
resource_id
duration_ms
status_code
error_code
```

Not every event requires every field.

The schema should remain small enough to be consistently implemented.

---

# 10. Sensitive Data in Logs

Logs are operational data and must follow the security architecture.

Never log:

* passwords
* access tokens
* refresh tokens
* API keys
* private keys
* database credentials
* payment credentials
* unnecessary PII
* complete authentication headers

Sensitive identifiers should be redacted, hashed, or omitted when appropriate.

Observability must not become a secondary data-exfiltration channel.

---

# 11. Request Correlation

Every API request should have a correlation identifier.

Example:

```text
Client Request
     |
     | X-Request-ID
     v
FastAPI
     |
     +---- Application logs
     |
     +---- Database context where useful
     |
     +---- External provider call
     |
     +---- Response
```

If a trusted request identifier is supplied by the client, the system must validate its format and prevent maliciously large or malformed identifiers.

Otherwise, the backend should generate one.

---

# 12. Metrics

Metrics represent aggregate system behavior.

Important metric categories include:

### Traffic

* request count
* requests per endpoint
* requests per status code

### Latency

* request duration
* database query duration
* external provider latency
* background job duration

### Errors

* HTTP 4xx rate
* HTTP 5xx rate
* application exceptions
* dependency failures

### Resources

* CPU
* memory
* disk
* connection pools
* database connections

### Business Operations

Where useful:

* registrations
* completed applications
* payments
* failed payments
* completed jobs
* webhook processing

Business metrics must avoid exposing unnecessary personal data.

---

# 13. The RED Method

For request-driven services, the architecture should prioritize:

* **Rate**
* **Errors**
* **Duration**

Example:

```text
API
 |
 +-- Rate       requests/sec
 +-- Errors     error rate
 +-- Duration   latency distribution
```

These metrics provide a useful initial representation of service behavior.

---

# 14. Resource Metrics

Infrastructure metrics provide context for application symptoms.

Important signals include:

* CPU utilization
* memory utilization
* disk utilization
* network traffic
* container restarts
* database connections
* database storage
* cache utilization
* object storage usage

Resource metrics should not be treated as the sole indicator of application health.

A service can be unhealthy while CPU usage remains low.

---

# 15. Database Observability

PostgreSQL requires dedicated observability.

Important signals include:

* connection count
* connection saturation
* query latency
* slow queries
* transaction duration
* lock contention
* deadlocks
* database errors
* storage growth
* cache effectiveness
* replication health if replication is introduced
* backup status

Application-level query timing should complement database-level monitoring.

---

# 16. Query Observability

The backend should measure query performance without logging sensitive query parameters unnecessarily.

Useful measurements include:

```text
repository method
query identifier
duration
row count
success/failure
```

The goal is to identify inefficient queries without turning telemetry into a copy of database contents.

Slow-query thresholds should be evidence-driven.

---

# 17. External Dependency Observability

External services are part of the system's reliability boundary.

For each significant provider, measure:

* request count
* success rate
* failure rate
* latency
* timeout rate
* retry count
* provider-specific errors

Example:

```text
Application
    |
    v
Payment Provider
    |
    +-- latency
    +-- success
    +-- timeout
    +-- rejected
    +-- unavailable
```

This allows engineers to distinguish internal failures from provider failures.

---

# 18. Distributed Tracing

Distributed tracing should be introduced when request complexity justifies it.

It is particularly valuable when a request crosses:

* multiple application components
* background jobs
* external providers
* queues
* several database operations
* future independently deployed services

A trace may look like:

```text
HTTP Request
  |
  +-- Authentication
  |
  +-- Use Case
       |
       +-- PostgreSQL Query
       |
       +-- External API
       |
       +-- PostgreSQL Update
```

Tracing should not be introduced solely because it is available.

The initial modular monolith can operate effectively with structured logs and metrics.

---

# 19. Frontend Observability

The Next.js frontend should provide useful client-side signals.

Potential signals include:

* page load performance
* client errors
* failed API requests
* route transitions
* Web Vitals
* critical user-flow failures

Frontend telemetry must respect privacy and must not collect sensitive form data.

Do not capture passwords, payment details, or arbitrary user input.

---

# 20. Backend Error Observability

Unhandled application exceptions should produce structured error telemetry.

An error record should provide:

* error type
* safe error message
* request ID
* trace ID where available
* service
* environment
* version
* endpoint
* relevant operation
* timestamp

The user-facing API response must remain safe and should not expose stack traces or internal implementation details.

---

# 21. Error Classification

Errors should be distinguishable by category.

```text
Client Error
   |
   +-- Validation
   +-- Authentication
   +-- Authorization
   +-- Not Found
   +-- Conflict

Server Error
   |
   +-- Application
   +-- Database
   +-- Dependency
   +-- Infrastructure
```

This classification improves both API behavior and observability.

---

# 22. Background Job Observability

If background jobs are introduced, each job should expose:

* job type
* execution ID
* queue
* start time
* duration
* success/failure
* retry count
* failure reason

Example:

```text
Queue
  ↓
Job
  ↓
Execution
  ├── started
  ├── processing
  ├── completed
  └── failed/retried
```

Failed jobs must not disappear silently.

---

# 23. Webhook Observability

Webhook processing requires dedicated telemetry.

Record:

* provider
* event type
* event identifier
* verification result
* processing result
* processing duration
* retry state
* idempotency outcome

Do not log sensitive webhook payloads indiscriminately.

A useful operational question should be answerable:

> Did we receive the event, verify it, process it, and produce the expected result?

---

# 24. Audit Events

Audit events are distinct from ordinary logs.

Audit records describe security or business actions that require durable historical accountability.

Examples:

* user role changed
* organization membership changed
* privileged action performed
* important record modified
* payment configuration changed
* administrative operation executed

Audit events should be stored according to the data architecture and retention requirements.

---

# 25. Security Observability

Security events should be observable without exposing sensitive data.

Examples:

* repeated failed authentication
* suspicious authorization failures
* credential reset
* privilege changes
* unexpected administrative operations
* webhook signature failures
* unusual request rates
* suspicious access patterns

Security alerts should integrate with the incident-response process.

---

# 26. Alerting

Alerts should be based on symptoms and meaningful risks.

Examples:

### Availability

```text
High 5xx rate
Service unavailable
Readiness failure
```

### Latency

```text
Sustained API latency degradation
Database latency degradation
External provider timeout increase
```

### Capacity

```text
Database connection saturation
Disk exhaustion risk
Memory pressure
```

### Security

```text
Abnormal authentication failures
Unexpected privileged activity
Repeated webhook verification failures
```

### Background Processing

```text
Queue backlog
Repeated job failures
Stuck jobs
```

---

# 27. Alert Severity

A practical severity model:

| Severity | Meaning                            |
| -------- | ---------------------------------- |
| Critical | Immediate production impact        |
| High     | Significant degradation or risk    |
| Medium   | Requires engineering attention     |
| Low      | Informational or planned follow-up |

Not every metric requires an alert.

Dashboards are appropriate when a signal is useful for investigation but does not require immediate action.

---

# 28. SLOs and SLIs

As production systems mature, important services should define:

### Service Level Indicators

Examples:

* successful request percentage
* API latency
* availability
* payment-processing success rate

### Service Level Objectives

Example:

```text
99.9% successful API requests
```

The actual targets must be chosen according to product requirements and operational capability.

SLOs should not be invented merely to appear mature.

---

# 29. Deployment Observability

Every production deployment should be identifiable.

Telemetry should allow engineers to determine:

```text
What version is running?
When was it deployed?
Who/what deployed it?
What changed?
Did errors increase afterward?
```

Application telemetry should therefore include a deployment/version identifier.

This enables correlation between releases and incidents.

---

# 30. Infrastructure Observability

Infrastructure telemetry should cover:

* compute
* networking
* PostgreSQL
* Redis where present
* object storage
* CDN/edge
* TLS
* backups
* deployment systems

Infrastructure dashboards should focus on system health rather than collecting every available metric.

---

# 31. Cost Observability

Observability itself creates cost.

Telemetry systems should therefore monitor:

* log volume
* metric cardinality
* trace volume
* storage retention
* external observability costs

Avoid extremely high-cardinality labels such as arbitrary user IDs or request URLs when they provide little operational value.

---

# 32. Cardinality Discipline

Metric labels must remain bounded.

Good:

```text
http_method
status_code
route
service
environment
```

Potentially dangerous:

```text
user_id
email
request_id
arbitrary URL
transaction_id
```

High-cardinality values belong in logs or traces rather than metrics when appropriate.

---

# 33. Retention

Different telemetry types may require different retention.

Example strategy:

| Data             | Typical approach                 |
| ---------------- | -------------------------------- |
| Debug logs       | Short retention                  |
| Application logs | Moderate retention               |
| Security events  | Longer retention                 |
| Audit records    | Business-defined retention       |
| Metrics          | Moderate/long retention          |
| Traces           | Shorter, sampled retention       |
| Backups          | Defined by recovery requirements |

Retention must follow security, privacy, operational, and regulatory requirements.

---

# 34. Sampling

Tracing and detailed telemetry may use sampling as system scale increases.

Possible strategy:

```text
Normal traffic
    ↓
Sampled traces

Errors
    ↓
Higher sampling priority

Critical operations
    ↓
Higher sampling priority
```

Sampling decisions should preserve useful incident evidence.

---

# 35. Local Development

Local development should provide useful observability without requiring the full production observability platform.

Developers should be able to inspect:

* application logs
* request IDs
* database errors
* API responses
* container health
* background job failures

Docker-based local environments should expose logs through normal development tooling.

---

# 36. Staging

Staging should resemble production operationally enough to validate:

* health checks
* logging
* metrics
* deployment telemetry
* error handling
* migrations
* external-provider integration behavior

Staging should not require production-scale observability infrastructure unless needed.

---

# 37. Production

Production should provide:

* centralized logs
* application metrics
* infrastructure metrics
* database monitoring
* error tracking
* health checks
* deployment visibility
* actionable alerts
* security events
* backup monitoring

Tracing should be introduced for systems where request complexity justifies it.

---

# 38. Observability Workflow

During an incident, engineers should be able to follow:

```text
Alert
  ↓
Dashboard
  ↓
Affected service
  ↓
Request / trace
  ↓
Structured logs
  ↓
Database / dependency telemetry
  ↓
Recent deployment
  ↓
Root cause
```

The goal is to reduce the time between detection and understanding.

---

# 39. Current Observability Posture

The current architecture prioritizes:

* structured application logs
* request correlation IDs
* health endpoints
* basic application metrics
* HTTP error monitoring
* database health and performance monitoring
* infrastructure metrics
* deployment/version identification
* security event logging
* backup monitoring

The initial platform does not require a large distributed observability stack.

---

# 40. Near-Term Improvements

As Frixel systems move toward production:

1. Standardize structured logging.
2. Standardize request IDs.
3. Define common application metrics.
4. Add centralized error tracking.
5. Add PostgreSQL monitoring.
6. Create production dashboards.
7. Establish actionable alerts.
8. Add deployment correlation.
9. Define security event schemas.
10. Define initial SLOs for critical services.
11. Add background-job telemetry when workers are introduced.
12. Add external-provider telemetry.

---

# 41. Future Observability Capabilities

Future systems may introduce:

* distributed tracing
* OpenTelemetry
* centralized telemetry pipelines
* advanced anomaly detection
* enterprise SIEM integration
* advanced service-level objectives
* synthetic monitoring
* real-user monitoring
* automated incident correlation
* dedicated observability platform
* multi-region monitoring

These capabilities should be introduced according to actual system complexity.

---

# 42. Current / Near-Term / Future Matrix

| Capability           | Current      | Near-Term               | Future                           |
| -------------------- | ------------ | ----------------------- | -------------------------------- |
| Structured logs      | Required     | Standardized schema     | Advanced pipelines               |
| Metrics              | Core metrics | Dashboards              | Advanced analytics               |
| Health checks        | Required     | Standardized            | Automated remediation            |
| Error tracking       | Basic        | Centralized             | Advanced correlation             |
| Request IDs          | Required     | Cross-service           | Distributed tracing              |
| Tracing              | Optional     | Selective               | Standard for distributed systems |
| Database monitoring  | Basic        | Detailed                | Advanced performance analytics   |
| Security telemetry   | Required     | Centralized             | SIEM integration                 |
| SLOs                 | Selective    | Critical services       | Organization-wide                |
| Synthetic monitoring | Not required | Selected critical flows | Broad coverage                   |
| RUM                  | Not required | Selected applications   | Standard where useful            |

---

# 43. Anti-Patterns

The following are discouraged:

* logging everything
* logging sensitive data
* using free-form logs exclusively
* creating alerts for every metric
* high-cardinality metrics without justification
* monitoring infrastructure without monitoring user impact
* treating CPU as application health
* introducing distributed tracing before there is distributed complexity
* keeping logs indefinitely
* collecting telemetry nobody uses
* creating dashboards without operational purpose
* allowing observability tooling to become a production dependency for core request handling

Observability systems should fail gracefully.

An outage in the telemetry backend must not normally make the application unavailable.

---

# 44. Observability Architecture Review Triggers

Review this architecture when:

* a new application is introduced
* a new external provider is integrated
* background processing is introduced
* the system becomes distributed
* production traffic increases substantially
* new compliance requirements appear
* security monitoring requirements change
* SLOs are introduced
* database scaling changes
* a major incident reveals insufficient telemetry

---

# 45. Observability ADRs

Significant observability decisions should be recorded as ADRs.

Examples:

* logging framework
* telemetry schema
* metrics platform
* tracing platform
* OpenTelemetry adoption
* error tracking provider
* retention policy
* sampling policy
* SLO definitions
* alerting strategy

---

# 46. Architectural Principle

Frixel observability architecture is:

> **Make important system behavior visible, correlate signals across boundaries, alert only when action is required, and keep telemetry proportional to system complexity.**

The progression is:

```text
Structured Logs
       ↓
Metrics
       ↓
Centralized Error Tracking
       ↓
Actionable Alerts
       ↓
Distributed Tracing
       ↓
Advanced Observability
```

Observability should evolve alongside the architecture.

The goal is not to collect the maximum amount of telemetry.

The goal is to make the system understandable enough that engineers can confidently detect, diagnose, operate, and improve it.
