# ADR-0010: Infrastructure Strategy

**Status:** Accepted
**Date:** 2026-10-05
**Amended:** 2026-11-08: backend references updated from FastAPI to NestJS per [ADR-0011](0011-backend-framework-nestjs.md). The decision itself is unchanged.

## Context

Frixel Labs needs an infrastructure strategy that supports its current position as an engineering company, consultancy, and Developer Academy while remaining capable of supporting future software products and SaaS offerings.

The initial platform does not require a large distributed infrastructure environment. The architecture therefore needs to prioritize:

* operational simplicity
* reproducibility
* security
* independent deployment
* observability
* predictable cost
* reliable backups
* controlled scaling
* environment isolation
* straightforward developer workflows

Frixel must also avoid creating infrastructure complexity merely because the technology is available.

In particular, the initial architecture does not justify adopting Kubernetes, operating a large self-managed cluster, or introducing multiple infrastructure platforms without a demonstrated requirement.

Infrastructure should support the application architecture rather than dictate it.

## Decision

Frixel Labs will use a **managed-first, containerized, reproducible infrastructure strategy**.

The infrastructure architecture will favor managed services where they materially reduce operational burden while retaining explicit infrastructure definitions, security boundaries, observability, and deployment automation.

The initial strategy is:

```text id="b6p3tx"
                         Internet
                            │
                         DNS / TLS
                            │
                       CDN / Edge
                            │
                ┌───────────┴───────────┐
                │                       │
             Next.js                NestJS
                │                       │
                └───────────┬───────────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
          PostgreSQL      Redis     Object Storage
              │
           Backups
```

The exact providers may change by product, cost, geography, or operational requirement. The architectural principles remain stable.

## Infrastructure Principles

### 1. Managed Services First

Frixel will prefer managed infrastructure when the service provides sufficient capability and materially reduces operational responsibility.

Preferred managed capabilities include:

* PostgreSQL
* object storage
* CDN
* DNS
* TLS
* compute
* container hosting
* monitoring
* secret management
* backup infrastructure

Self-hosting is permitted when there is a clear technical, financial, operational, regulatory, or product requirement.

The objective is not to avoid self-hosting categorically. The objective is to avoid operating infrastructure that Frixel does not need to operate.

### 2. Containers for Application Workloads

Backend application workloads will be containerized where practical.

Containers provide:

* reproducible runtime environments
* consistent local and deployment environments
* immutable application artifacts
* easier deployment automation
* clearer dependency boundaries

The container image should represent a deployable application artifact.

Production deployments should use explicit versions rather than mutable tags such as:

```text
latest
```

### 3. Kubernetes Is Not the Initial Platform

Frixel will **not adopt Kubernetes by default**.

Kubernetes may be evaluated in the future if the platform develops requirements that justify its operational complexity.

Potential future drivers include:

* substantial workload scale
* many independently deployed services
* complex scheduling requirements
* multi-cluster requirements
* infrastructure portability requirements
* sophisticated workload isolation
* platform engineering requirements

Until such requirements exist, simpler container hosting is preferred.

### 4. Environment Separation

Frixel will maintain logical separation between:

* development
* staging
* production

Production must not depend on developer machines or development infrastructure.

The environments should have appropriately isolated:

* credentials
* databases
* secrets
* application configuration
* infrastructure resources
* monitoring
* access permissions

A production system must never use development credentials or development data as an operational dependency.

### 5. Production Isolation

Production infrastructure must be isolated from ordinary development access.

Access should follow least privilege.

Where supported by the infrastructure provider, production resources should use:

* private networking
* restricted firewall rules
* private database access
* controlled administrative access
* dedicated credentials
* audit logging

Databases should not be publicly exposed unless there is a specific, documented requirement.

### 6. Reproducible Infrastructure

Infrastructure configuration should be version controlled.

The target architecture is:

```text id="z4b3ng"
Infrastructure Code
        ↓
Version Control
        ↓
Review
        ↓
CI Validation
        ↓
Apply / Deploy
```

Manual production configuration should be minimized.

Infrastructure-as-code may use Terraform, OpenTofu, provider-native infrastructure definitions, or another appropriate tool depending on actual requirements.

The tooling choice should not become more complex than the infrastructure it manages.

### 7. Configuration and Secrets Are Separate

Application configuration and secrets must be treated differently.

Configuration may include:

* environment
* feature flags
* service endpoints
* non-sensitive operational settings

Secrets include:

* database credentials
* API keys
* signing keys
* access tokens
* encryption keys
* provider credentials

Secrets must not be committed to Git.

Production secrets should be managed through an appropriate secret-management mechanism rather than embedded in images or source code.

### 8. PostgreSQL Is the Primary Stateful Infrastructure

PostgreSQL is the authoritative transactional system of record as defined in ADR-0005.

The initial infrastructure should prefer managed PostgreSQL where practical.

Production PostgreSQL must have:

* automated backups
* appropriate retention
* encryption
* restricted network access
* monitoring
* tested restoration procedures

Database infrastructure should not be tightly coupled to application container lifecycles.

### 9. Redis Is Supporting Infrastructure

Redis is optional supporting infrastructure.

It may be used for:

* caching
* temporary state
* rate limiting
* job queues
* short-lived coordination

Redis must not become the authoritative system of record.

If Redis becomes unavailable, the application should fail safely or degrade according to the specific feature rather than silently treating Redis as durable transactional storage.

### 10. Object Storage for Binary Data

Binary assets should generally be stored in object storage rather than PostgreSQL.

Examples include:

* uploaded documents
* images
* generated files
* media
* backups or artifacts where appropriate

PostgreSQL should store metadata and references to those objects.

The architecture therefore separates:

```text id="k3m2h7"
PostgreSQL
  ↓
Metadata / ownership / lifecycle

Object Storage
  ↓
Binary content
```

### 11. CDN and Edge Services

Public web assets and suitable application content should use a CDN or edge layer where it provides meaningful performance, availability, or caching benefits.

The edge layer may provide:

* TLS termination
* caching
* compression
* static asset delivery
* basic traffic protection
* request routing

Dynamic application behavior remains authoritative in the application layer.

### 12. Stateless Application Workloads

Application instances should remain stateless wherever practical.

Persistent state should reside in appropriate infrastructure such as:

* PostgreSQL
* object storage
* Redis where explicitly appropriate

This allows application instances to be replaced, restarted, or scaled without losing authoritative application state.

### 13. Independent Application Deployment

The Next.js frontend and NestJS backend should be independently deployable.

Conceptually:

```text id="s6w2ca"
Git Commit
    │
    ├── Frontend Build → Frontend Artifact → Deployment
    │
    └── Backend Build  → Backend Artifact  → Deployment
```

Independent deployment does not require separate repositories.

The monorepo remains the source-control boundary established in ADR-0001.

### 14. CI/CD Is the Default Deployment Path

Production deployment should follow an automated pipeline.

The intended progression is:

```text id="j5e3kd"
Pull Request
    ↓
CI
    ├── Lint
    ├── Type Check
    ├── Unit Tests
    ├── Integration Tests
    └── Security Checks
    ↓
Build Artifact
    ↓
Staging
    ↓
Verification
    ↓
Production
```

Manual production deployment should be reserved for exceptional operational circumstances.

### 15. Immutable Deployment Artifacts

A deployment should identify the exact application version being deployed.

Artifacts should be traceable to:

* repository commit
* build
* environment
* deployment
* relevant migration version

This allows Frixel to determine what is running and supports reliable rollback.

### 16. Database Migrations Are Part of Deployment

Database schema changes must be version controlled and treated as part of application delivery.

Migrations should support backward-compatible deployment where necessary.

The preferred migration progression is:

```text id="w2z7l4"
Expand
  ↓
Deploy Compatible Application
  ↓
Migrate Data
  ↓
Switch Behavior
  ↓
Contract / Remove Old Structure
```

Application deployment must not assume that a database migration can always occur instantaneously without compatibility considerations.

### 17. Health Checks Are Required

Production workloads should expose appropriate health signals.

At minimum, backend services should distinguish between:

```text id="qv8w2p"
Liveness
    ↓
Is the process functioning?

Readiness
    ↓
Can the instance safely receive traffic?
```

Health checks should not perform expensive operations or create significant load.

### 18. Graceful Shutdown

Application workloads should support graceful shutdown.

During deployment or infrastructure events, the application should:

1. stop accepting new work where appropriate
2. allow active requests to complete
3. close database connections
4. stop background processing safely
5. release resources
6. terminate within a controlled timeout

This is particularly important for containerized workloads.

### 19. Scaling Is Evidence-Driven

Frixel will scale infrastructure based on observed requirements.

Relevant signals include:

* CPU utilization
* memory utilization
* request rate
* latency
* database utilization
* connection pool saturation
* queue depth
* storage growth
* error rates
* cost

The architecture should prefer vertical scaling and simple horizontal scaling before introducing more sophisticated infrastructure.

### 20. Autoscaling Is Not Automatic by Default

Autoscaling may be introduced where workload characteristics justify it.

The team should first understand:

* what resource is constrained
* how demand changes
* acceptable latency
* startup time
* database limits
* cost implications
* failure behavior

Autoscaling the application without understanding database or downstream constraints can simply move the bottleneck.

### 21. Background Workers Are Introduced Deliberately

Long-running or asynchronous workloads should not block normal HTTP request processing.

Where appropriate:

```text id="d8s2q5"
API
 ↓
Queue
 ↓
Worker
 ↓
PostgreSQL / External Service
```

A worker may initially run as a separate deployment while remaining part of the same application architecture.

A distributed job platform should only be introduced when actual workload requirements justify it.

### 22. External Dependencies Must Be Isolated

External services should be treated as unreliable dependencies.

Applications should define appropriate:

* timeouts
* retries
* retry limits
* backoff
* circuit-breaking or failure isolation where useful
* idempotency
* error classification
* observability

Retries must not amplify failures or create duplicate side effects.

### 23. DNS and TLS Are Foundational

Production systems must use managed DNS and valid TLS.

TLS should protect:

* browser-to-edge traffic
* application-to-application traffic where appropriate
* administrative access
* sensitive external integrations

Certificates should be automated where practical.

### 24. Network Security Is Deny by Default

Network access should be explicitly permitted rather than broadly exposed.

A simplified production model is:

```text id="x8w2fj"
Internet
   │
   ↓
Edge
   │
   ↓
Application
   │
   ├──→ PostgreSQL
   ├──→ Redis
   └──→ Object Storage
```

The database and internal infrastructure should not be directly reachable from arbitrary public clients.

### 25. Cost Is an Architectural Constraint

Infrastructure decisions must consider total operational cost.

Cost evaluation should include:

* compute
* storage
* database
* bandwidth
* backups
* observability
* managed-service fees
* operational engineering time

A technically sophisticated solution that provides little practical benefit is not automatically the better architecture.

### 26. Backups Must Be Tested Through Restoration

Having backups is not sufficient.

Frixel must periodically verify that backups can actually be restored.

The recovery process should establish:

* backup availability
* restoration procedure
* expected restoration time
* data integrity
* required credentials
* dependency availability

Recovery requirements should be expressed through appropriate RPO and RTO targets as the system becomes operationally significant.

## Alternatives Considered

### 1. Kubernetes-First Infrastructure

**Rejected.**

Kubernetes provides substantial capabilities but introduces significant operational complexity.

The current platform does not require:

* cluster orchestration
* multi-cluster management
* complex scheduling
* sophisticated service meshes
* large-scale workload management

Simpler container hosting is more appropriate initially.

### 2. Fully Self-Managed Infrastructure

**Rejected as the default.**

Operating every component independently would increase:

* maintenance
* patching
* monitoring
* backup responsibility
* security responsibility
* incident-response requirements

Self-hosting remains an option when there is a concrete reason to do so.

### 3. Serverless-First Architecture

**Rejected as the universal strategy.**

Serverless may be useful for selected workloads, but Frixel's backend architecture is based on long-running NestJS (Node.js) application workloads and PostgreSQL.

Serverless should therefore be evaluated per workload rather than adopted as the company-wide infrastructure model.

### 4. One Large Self-Managed Virtual Machine

**Rejected as the long-term architectural default.**

A single VPS can be appropriate for small deployments and prototypes, but it creates a concentration of:

* compute
* state
* deployment
* failure
* operational responsibility

Small deployments may still use a VPS where the cost and simplicity make it appropriate.

### 5. Multiple Cloud Providers by Default

**Rejected.**

Multi-cloud infrastructure increases:

* operational complexity
* networking complexity
* observability requirements
* identity management
* deployment complexity
* cost management

Multiple providers should only be introduced when a real requirement exists.

## Consequences

### Positive

* Keeps infrastructure proportional to current requirements.
* Reduces operational overhead.
* Encourages managed services where they provide genuine value.
* Maintains reproducible deployments.
* Supports independent frontend and backend deployment.
* Provides a clear path toward scaling.
* Reduces accidental production coupling.
* Establishes security and environment boundaries early.
* Makes infrastructure changes reviewable.
* Avoids premature Kubernetes adoption.
* Preserves flexibility for future infrastructure products.

### Negative

* Managed services may create provider dependency.
* Some advanced infrastructure capabilities may not be immediately available.
* Self-hosting may occasionally be cheaper at very small scale.
* Provider-specific tooling may need replacement if portability becomes important.
* Some infrastructure decisions must be revisited as workloads grow.

### Neutral

* Infrastructure provider choice is not permanently fixed by this ADR.
* Containers remain the preferred application packaging mechanism.
* Kubernetes remains a future option rather than a current requirement.
* Infrastructure products built by Frixel in the future may have different requirements from internal company infrastructure.

## Architectural Impact

The initial deployment architecture is:

```text id="qj9t2x"
                         Internet
                            │
                            ▼
                      DNS / TLS / CDN
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
        Next.js App                 NestJS API
              │                           │
              └─────────────┬─────────────┘
                            │
             ┌──────────────┼──────────────┐
             ▼              ▼              ▼
        PostgreSQL       Redis       Object Storage
             │
             ▼
          Backups
```

The infrastructure architecture is deliberately compatible with the modular-monolith application architecture.

Infrastructure does not introduce distributed application boundaries unless those boundaries are independently justified.

## Environment Model

The target environment structure is:

```text id="m1j5p8"
Development
    │
    ├── Local Containers
    ├── Local PostgreSQL
    └── Local Supporting Services

Staging
    │
    ├── Application
    ├── PostgreSQL
    ├── Supporting Services
    └── Verification

Production
    │
    ├── Application
    ├── PostgreSQL
    ├── Supporting Services
    ├── Monitoring
    └── Backups
```

Development environments should be disposable where practical.

Staging should provide sufficient production similarity to validate deployments without requiring exact infrastructure parity.

Production should remain isolated and protected.

## Current, Near-Term, and Future Position

### Current

* Containerized application workloads.
* Managed infrastructure preferred.
* Development, staging, and production separation.
* PostgreSQL as primary stateful infrastructure.
* Redis optional.
* Object storage for binary assets.
* No Kubernetes requirement.
* Automated deployment direction.
* Version-controlled infrastructure.
* Production secrets separated from source code.
* Backups and restoration treated as operational requirements.

### Near-Term

* Establish reproducible local infrastructure.
* Establish staging and production environments.
* Containerize deployable workloads.
* Implement CI/CD.
* Establish managed PostgreSQL.
* Establish object storage where required.
* Establish monitoring and alerting.
* Implement automated backups.
* Document restoration procedures.
* Introduce infrastructure-as-code as operational complexity warrants.

### Future

Potential future capabilities include:

* horizontal application scaling
* autoscaling
* dedicated worker infrastructure
* managed message brokers
* advanced edge routing
* infrastructure-as-code automation
* multi-region deployment
* disaster recovery environments
* Kubernetes where justified
* dedicated platform engineering
* infrastructure products offered by Frixel

These capabilities are not commitments to immediate implementation.

## Infrastructure Evolution Path

The expected progression is:

```text id="g5r1cn"
Simple Managed Deployment
        ↓
Containerized Applications
        ↓
Automated CI/CD
        ↓
Managed Stateful Services
        ↓
Horizontal Scaling
        ↓
Dedicated Workers
        ↓
Selective Distributed Infrastructure
        ↓
Advanced Orchestration Only If Required
```

Each step should be driven by actual requirements.

## Service Provider Selection

Provider selection should consider:

| Criterion              | Importance            |
| ---------------------- | --------------------- |
| Reliability            | High                  |
| Security               | High                  |
| Operational simplicity | High                  |
| Cost                   | High                  |
| Regional availability  | High                  |
| PostgreSQL support     | High                  |
| Deployment support     | High                  |
| Observability          | High                  |
| Backup/recovery        | High                  |
| Portability            | Medium                |
| Developer experience   | Medium                |
| Advanced features      | Requirement-dependent |

The cheapest provider is not automatically the best choice, nor is the provider with the most features.

The preferred provider is the one that satisfies the actual requirements with the lowest reasonable operational complexity.

## Infrastructure Ownership

Infrastructure responsibilities should be explicit.

| Area                   | Primary Responsibility                       |
| ---------------------- | -------------------------------------------- |
| Application runtime    | Engineering                                  |
| Application deployment | Engineering                                  |
| Database schema        | Backend/domain ownership                     |
| Database operations    | Engineering / infrastructure responsibility  |
| Secrets                | Controlled infrastructure/security ownership |
| DNS/TLS                | Infrastructure responsibility                |
| Monitoring             | Engineering / infrastructure                 |
| Backups                | Infrastructure responsibility                |
| Disaster recovery      | Engineering / infrastructure                 |
| Security controls      | Engineering / security responsibility        |
| Cost monitoring        | Company / engineering                        |

As Frixel grows, these responsibilities may become dedicated roles or teams.

## Related Architecture

This ADR is governed by and should be read with:

* `01-architecture/01-architecture-overview.md`
* `01-architecture/03-architecture-principles.md`
* `01-architecture/04-monorepo-architecture.md`
* `01-architecture/05-application-architecture.md`
* `01-architecture/06-backend-architecture.md`
* `01-architecture/08-data-architecture.md`
* `01-architecture/09-infrastructure-architecture.md`
* `01-architecture/10-security-architecture.md`
* `01-architecture/11-observability-architecture.md`

Relevant diagrams:

* `01-architecture/diagrams/07-infrastructure-architecture.md`
* `01-architecture/diagrams/08-security-architecture.md`
* `01-architecture/diagrams/09-observability-architecture.md`

## Related ADRs

* ADR-0001: Monorepo
* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0005: PostgreSQL as System of Record
* ADR-0008: Event Architecture
* ADR-0009: Service Extraction Criteria

## Review Conditions

This ADR should be reviewed when:

* infrastructure scale materially increases
* Kubernetes becomes a realistic consideration
* multiple regions become necessary
* multi-cloud becomes a business requirement
* infrastructure costs materially change
* availability requirements increase
* disaster recovery requirements change
* service extraction introduces additional infrastructure boundaries
* infrastructure products become an active Frixel business area
* managed infrastructure no longer satisfies material technical or operational requirements

Any major infrastructure platform change should be accompanied by an additional ADR rather than silently changing the architectural strategy.

## Decision Summary

Frixel Labs will use a **managed-first, containerized, reproducible, secure, and evidence-driven infrastructure strategy**.

The company will avoid unnecessary infrastructure complexity, use managed services where practical, keep production isolated, automate deployments, protect stateful infrastructure, and scale according to measured requirements.

Kubernetes, multi-cloud, multi-region infrastructure, and other advanced platforms remain future options rather than current commitments.

The governing principle is:

> **Operate the simplest infrastructure that reliably satisfies the system's actual requirements.**
