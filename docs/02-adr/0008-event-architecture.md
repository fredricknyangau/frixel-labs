# ADR-0008: Event Architecture

**Status:** Accepted
**Date:** 2026-10-05

## Context

Frixel Labs is initially being built around a modular monolith with PostgreSQL as the authoritative transactional system of record.

As the company develops software products, consultancy systems, and Academy capabilities, different parts of the platform may eventually need to react to significant business events. Examples include:

* A user completing an Academy enrollment.
* An organization being created.
* A consultancy engagement changing state.
* A payment being confirmed.
* A security-sensitive action being performed.
* A background operation needing asynchronous processing.

Event-driven architecture can provide useful decoupling, asynchronous processing, integration capabilities, and scalability. However, introducing message brokers, distributed event infrastructure, or asynchronous communication between modules also introduces operational and architectural complexity.

Frixel Labs does not currently have sufficient scale or workload requirements to justify making distributed event infrastructure a foundational part of the platform.

The architecture therefore needs to distinguish between:

1. **Domain and transactional events**, which may be useful inside the modular monolith.
2. **Integration events**, which may be required when communicating with external systems.
3. **Distributed event infrastructure**, which should only be introduced when justified by actual system requirements.

The decision must preserve a simple transactional model while leaving a controlled path toward asynchronous and event-driven capabilities.

## Decision

Frixel Labs will **not adopt distributed event-driven architecture as a default architectural pattern at this stage**.

The initial architecture will use **explicit synchronous application flows and PostgreSQL transactions as the default mechanism for coordinating business operations**.

Domain events and transactional events may be introduced where they provide a clear architectural benefit, but they must remain subordinate to the authoritative transaction and domain boundaries.

### 1. Synchronous application flows are the default

A normal business operation should follow the established application architecture:

```text
API Request
    ↓
Application Use Case
    ↓
Domain Logic
    ↓
Repository
    ↓
PostgreSQL Transaction
```

The system should not introduce asynchronous messaging merely to create additional architectural separation.

### 2. Domain events may be used for meaningful domain changes

A module may emit an internal domain event when a significant business state transition occurs.

Examples:

```text
EnrollmentCompleted
PaymentConfirmed
OrganizationCreated
EngagementActivated
UserSuspended
```

Domain events should represent meaningful business facts rather than low-level implementation details.

For example:

```text
PaymentConfirmed
```

is preferable to an event such as:

```text
PaymentRowUpdated
```

The event should belong to the domain that owns the underlying business fact.

### 3. Events do not replace transactional integrity

A domain event must not be treated as an alternative to the primary PostgreSQL transaction.

For operations requiring atomicity:

```text
Business State Change
        +
Required Transactional Data
```

must be committed consistently within the appropriate transaction boundary.

The system must not depend on an asynchronous event consumer to make the primary transaction valid.

### 4. In-process events are preferred initially

Where asynchronous or decoupled reactions are useful within the modular monolith, Frixel may use an in-process event mechanism before introducing external infrastructure.

Conceptually:

```text
Application Use Case
        ↓
Domain State Change
        ↓
Domain Event
        ↓
In-Process Handler
```

This provides useful separation without immediately introducing:

* Kafka
* RabbitMQ
* NATS
* cloud message buses
* distributed event brokers
* additional operational infrastructure

The specific implementation mechanism is an implementation concern and does not require a separate architectural decision unless it materially affects system boundaries.

### 5. External integration events require stronger reliability guarantees

When a business event must reliably reach an external system, an in-memory or in-process event is insufficient.

Examples include:

```text
PostgreSQL
    ↓
External payment provider

PostgreSQL
    ↓
Email/SMS provider

PostgreSQL
    ↓
Future analytics platform
```

In such cases, an **outbox pattern** may be introduced when justified.

Conceptually:

```text
Application Transaction
        │
        ├── Domain State Change
        │
        └── Outbox Event
                 ↓
          Event Dispatcher
                 ↓
       External System / Broker
```

The outbox becomes part of the same PostgreSQL transaction as the business state change, allowing the system to avoid the failure mode where the database transaction succeeds but event publication is lost.

The outbox pattern is therefore a future capability, not a mandatory requirement for every transaction.

### 6. Distributed messaging requires explicit justification

A message broker or distributed event platform may only be introduced when concrete requirements justify its operational and architectural cost.

Potential justification includes:

* sustained asynchronous workloads
* independent scaling requirements
* reliable cross-process event delivery
* multiple independent consumers
* external integration requirements
* long-running workflows
* workload isolation
* event replay requirements
* independently deployable components
* organizational ownership boundaries
* demonstrated limitations of the current architecture

The presence of a possible future use case is not sufficient justification.

### 7. Event contracts must be explicit

When events become externally consumed or cross a meaningful architectural boundary, their contracts must be explicitly defined.

An event contract should establish at minimum:

* event name
* event version
* event identifier
* occurrence timestamp
* producing domain
* aggregate/resource identifier
* event payload
* schema evolution expectations
* delivery semantics
* retry behavior
* failure handling
* idempotency expectations

Example conceptual structure:

```text
Event
├── id
├── type
├── version
├── occurred_at
├── producer
├── aggregate_id
└── payload
```

Events should contain business facts required by consumers and should not expose internal database implementation details unnecessarily.

### 8. Consumers must be idempotent

Any event processing mechanism that can retry delivery must assume that an event may be delivered more than once.

Consumers must therefore be designed to safely handle duplicate delivery where applicable.

The architecture must not assume exactly-once processing unless a future infrastructure decision explicitly establishes and guarantees such semantics.

### 9. Event ordering must not be assumed globally

Consumers must not rely on global event ordering unless ordering is explicitly established for a specific event stream or aggregate.

Where ordering matters, the relevant domain boundary must define the ordering requirement explicitly.

### 10. Events are not a substitute for APIs

Events and APIs serve different purposes.

APIs are appropriate for:

* synchronous queries
* commands requiring immediate responses
* user-facing operations
* explicit request/response interactions

Events are appropriate for:

* communicating that something happened
* asynchronous reactions
* integration workflows
* decoupled downstream processing

The architecture should not replace straightforward synchronous interactions with events without a concrete benefit.

### 11. Event-driven architecture remains a future evolution path

Frixel may evolve toward more event-driven architecture as system requirements mature.

A possible evolution path is:

```text
Current
  ↓
Synchronous Modular Monolith
  ↓
Domain Events Where Useful
  ↓
Transactional Outbox Where Required
  ↓
Message Broker Where Justified
  ↓
Selective Distributed Event Processing
```

Each stage requires evidence from actual workloads and operational requirements.

The architecture should not skip directly to the final stage.

## Alternatives Considered

### 1. Full event-driven architecture from the beginning

**Rejected.**

Introducing a message broker and distributed event processing from the beginning would increase:

* operational complexity
* deployment requirements
* debugging difficulty
* failure modes
* observability requirements
* local development complexity
* infrastructure cost

The current scale and architecture do not justify those costs.

### 2. No events at all

**Rejected.**

Completely prohibiting events would make future asynchronous workflows, integrations, and domain-level decoupling unnecessarily difficult.

The architecture should permit events where they provide clear value.

### 3. Event-driven communication between every module

**Rejected.**

Modules should not communicate through events by default.

Excessive event-based communication can make business flows difficult to understand and debug and can create implicit dependencies between modules.

Explicit application-level interactions remain the default.

### 4. Message broker as the primary integration mechanism

**Rejected for the current architecture.**

A broker may become appropriate later, but introducing one now would create infrastructure and operational requirements without demonstrated need.

### 5. Database triggers as the primary event mechanism

**Rejected.**

Business events should remain explicit in application and domain logic.

Database triggers can make application behavior implicit and harder to reason about, test, observe, and evolve.

Database constraints and database-native mechanisms remain appropriate for data integrity, but they are not the primary domain-event architecture.

## Consequences

### Positive

* Keeps the initial architecture simple.
* Preserves PostgreSQL as the authoritative transactional system.
* Avoids premature message-broker infrastructure.
* Makes important domain events possible without requiring distributed systems.
* Provides a clear path toward reliable asynchronous processing.
* Encourages explicit business boundaries.
* Reduces operational and debugging complexity.
* Allows event-driven capabilities to be introduced incrementally.
* Supports future integrations without making them architectural requirements today.

### Negative

* Some future asynchronous workflows will require additional architectural work.
* In-process events do not provide durable distributed delivery.
* External integrations may eventually require an outbox or messaging infrastructure.
* Event contracts and idempotency become additional responsibilities once events cross architectural boundaries.
* Some workloads that could theoretically be asynchronous will remain synchronous until there is evidence to justify changing them.

### Neutral

* Events remain an architectural capability rather than a mandatory communication mechanism.
* The modular monolith remains the primary deployment boundary.
* PostgreSQL remains the authoritative source of transactional truth.
* Future adoption of messaging infrastructure will require an explicit architectural decision.

## Architectural Impact

This decision reinforces the following architectural boundaries:

```text
API
 ↓
Application Use Case
 ↓
Domain
 ↓
PostgreSQL Transaction
```

Where events provide genuine value:

```text
Domain State Change
        ↓
     Event
        ↓
 ┌──────┴──────┐
 ↓             ↓
In-Process   Future
Handler      Integration
             / Outbox
```

The architecture therefore distinguishes between:

| Mechanism                             | Current Position                               |
| ------------------------------------- | ---------------------------------------------- |
| Synchronous application flow          | Default                                        |
| Domain events                         | Allowed when justified                         |
| In-process events                     | Preferred initial event mechanism              |
| Transactional outbox                  | Future capability when reliability requires it |
| Message broker                        | Future, evidence-driven                        |
| Distributed event architecture        | Future, not adopted                            |
| Database triggers for business events | Not preferred                                  |
| Events replacing APIs                 | Not adopted                                    |

This decision also supports the service-extraction strategy defined in ADR-0009. A module should not be extracted into a service merely because it could communicate through events.

## Related Architecture

This ADR is governed by and should be read with:

* `01-architecture/01-architecture-overview.md`
* `01-architecture/03-architecture-principles.md`
* `01-architecture/05-application-architecture.md`
* `01-architecture/06-backend-architecture.md`
* `01-architecture/08-data-architecture.md`
* `01-architecture/09-infrastructure-architecture.md`
* `01-architecture/11-observability-architecture.md`

Relevant diagrams:

* `01-architecture/diagrams/03-application-architecture.md`
* `01-architecture/diagrams/04-backend-architecture.md`
* `01-architecture/diagrams/06-data-architecture.md`
* `01-architecture/diagrams/07-infrastructure-architecture.md`

## Related ADRs

* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0005: PostgreSQL as System of Record
* ADR-0009: Service Extraction Criteria
* ADR-0010: Infrastructure Strategy

## Review Conditions

This ADR should be reviewed when:

* asynchronous workloads become a significant part of the platform
* reliable cross-process event delivery becomes necessary
* multiple independent consumers emerge
* external integrations require durable event delivery
* event replay becomes a material requirement
* long-running workflows require asynchronous orchestration
* modules require independent scaling because of event-driven workloads
* a message broker is being considered
* a service extraction introduces cross-process event communication
* event volume or latency requirements materially exceed the capabilities of the current approach

A new ADR should be created if Frixel adopts a specific distributed messaging technology or materially changes its event architecture.

## Decision Summary

Frixel Labs will **not adopt distributed event-driven architecture by default**.

The platform will use synchronous application flows and PostgreSQL transactions as the foundation. Domain events may be introduced where they represent meaningful business facts and provide genuine decoupling value. In-process events are preferred initially. Durable cross-process delivery may later use an outbox pattern, followed by messaging infrastructure only when actual requirements justify it.

The governing principle is:

> **Use events when they solve a real architectural problem, not because event-driven architecture is fashionable.**
