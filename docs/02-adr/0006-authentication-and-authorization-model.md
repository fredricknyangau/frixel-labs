# ADR-0006: Authentication and Authorization Model

**Status:** Accepted
**Date:** 2026-10-05

## Context

Frixel Labs will operate multiple applications and business capabilities that require authenticated access and controlled authorization.

The platform must support users interacting with capabilities such as:

* Consultancy.
* Developer Academy.
* Content.
* Internal administration.
* Future software products and services.

As the platform grows, different users may have different organizational relationships and permissions.

The authentication and authorization model therefore needs to provide:

* Reliable user identity.
* Secure authentication.
* Controlled session or token management.
* Explicit authorization.
* Role-based access control.
* Organization membership.
* Tenant isolation where applicable.
* A clear separation between authentication and authorization.
* A backend-controlled security boundary.
* A path toward stronger authentication capabilities without redesigning the entire application.

The frontend cannot be treated as the security boundary because requests may originate from clients other than the primary web application.

## Decision

Frixel Labs will use a **centralized identity and authorization model**, with the backend remaining authoritative for authentication validation and authorization decisions.

The architecture separates:

```text
Identity
   │
   ▼
Authentication
   │
   ▼
User / Session
   │
   ▼
Organization Membership
   │
   ▼
Roles / Permissions
   │
   ▼
Authorization
   │
   ▼
Protected Resource
```

Authentication establishes **who the actor is**.

Authorization establishes **what that actor is permitted to do**.

These responsibilities must not be conflated.

## Identity Model

A user will have a canonical identity within the Frixel Labs platform.

The identity model should support:

* Unique user identity.
* Verified contact information where required.
* Authentication credentials or external identity providers.
* Account status.
* Organization memberships.
* Roles and permissions.
* Security-related metadata.

User identity should be represented independently from any individual product or application.

This allows the same identity to participate in multiple Frixel Labs capabilities where appropriate.

## Authentication

Authentication will be handled through a backend-controlled authentication boundary.

The exact mechanism may use secure sessions, tokens, or an external identity provider depending on the application requirements, but the security properties remain consistent:

* Credentials must be protected.
* Authentication state must be securely established.
* Authentication failures must not disclose sensitive information.
* Sessions or tokens must have controlled lifetimes.
* Revocation and account disablement must be possible where required.
* Sensitive authentication operations must be observable and auditable.

The frontend may initiate authentication flows and maintain user-facing state, but it does not independently determine whether a user is authenticated.

## Session and Token Strategy

The platform will prefer the simplest secure mechanism appropriate to the client type.

For browser-based applications, secure server-managed sessions or appropriately protected authentication mechanisms are preferred over exposing long-lived credentials to browser JavaScript.

Where token-based authentication is required, tokens must have:

* Explicit expiration.
* Appropriate scope.
* Secure storage and transport.
* Controlled issuance.
* Appropriate revocation or rotation mechanisms.

Long-lived bearer credentials should not be used unnecessarily.

Authentication mechanisms must be selected according to the client and threat model rather than applied uniformly to every future application.

## Authorization

Authorization will be enforced by the backend.

A request should conceptually follow:

```text
Request
  │
  ▼
Authenticate Actor
  │
  ▼
Resolve Organization / Context
  │
  ▼
Evaluate Permission
  │
  ▼
Execute Authorized Operation
```

A successful authentication does not imply authorization.

Every protected operation must enforce the relevant authorization requirements.

## Role-Based Access Control

Frixel Labs will use **role-based access control (RBAC)** as the primary authorization model.

Roles provide a manageable abstraction between users and permissions.

Conceptually:

```text
User
 │
 └── Membership
       │
       └── Role
             │
             ├── Permission A
             ├── Permission B
             └── Permission C
```

Roles should represent meaningful responsibilities rather than arbitrary collections of permissions.

Permissions should be sufficiently explicit that sensitive operations can be evaluated clearly.

The system should avoid embedding authorization decisions solely in frontend route visibility or UI state.

## Organization Membership

Where a capability is organization-based, users will access resources through explicit organization membership.

The conceptual model is:

```text
User
  │
  ▼
Organization Membership
  │
  ├── Organization
  └── Role
```

This allows one user to participate in multiple organizations with different roles where required.

Organization context must be explicitly resolved before accessing organization-owned resources.

## Tenant Isolation

For multi-tenant applications, authorization must enforce tenant boundaries.

A request for organization-owned data must establish:

1. The authenticated user.
2. The relevant organization.
3. The user's membership in that organization.
4. The user's permissions within that organization.
5. The resource's ownership or permitted relationship to that organization.

Conceptually:

```text
Authenticated User
       │
       ▼
Organization Membership
       │
       ▼
Authorization
       │
       ▼
Organization-owned Resource
```

Tenant isolation is primarily an application authorization responsibility.

PostgreSQL Row-Level Security may be introduced as defense-in-depth where the risk and architecture justify it, consistent with ADR-0005.

## Administrative Access

Administrative privileges will be treated as high-risk authorization capabilities.

Administrative roles should:

* Have explicit permissions.
* Be granted deliberately.
* Be auditable.
* Follow least-privilege principles.
* Receive stronger security controls where appropriate.

Administrative interfaces must not rely on the frontend to prevent unauthorized access.

The backend must enforce administrative permissions independently.

## Passwords

Where Frixel Labs directly manages passwords:

* Passwords must never be stored in plaintext.
* Passwords must use an appropriate password-hashing algorithm.
* Authentication attempts should be protected against abuse.
* Password reset flows must use secure, time-limited mechanisms.
* Password-related operations must avoid revealing whether sensitive account information exists.

The platform should avoid implementing custom cryptographic mechanisms.

## Multi-Factor Authentication

Multi-factor authentication may be introduced for accounts or operations where the risk justifies it.

Higher-risk capabilities may require stronger authentication controls, including:

* Administrative access.
* Security-sensitive account changes.
* High-value operations.
* Privileged organizational actions.

MFA is therefore a supported evolution of the identity architecture rather than a requirement that every current capability must implement immediately.

## External Identity Providers

External identity providers may be introduced where they provide a meaningful benefit, such as:

* Enterprise authentication.
* Social login.
* Academy integrations.
* Organizational identity management.

External identity providers must not replace the internal authorization model.

An external provider establishes identity; Frixel Labs remains responsible for determining what the authenticated identity is authorized to access.

## API Authorization

Every protected API endpoint must enforce authorization appropriate to the operation.

Authorization should occur as close as practical to the application operation that requires the permission.

Authorization must not depend exclusively on:

* Hidden frontend routes.
* Disabled UI controls.
* Client-side state.
* Request parameters supplied by the client.

The server must independently establish the authorization context.

## Authentication and Authorization Events

Security-sensitive identity events should be observable and, where appropriate, auditable.

Examples include:

* Successful authentication.
* Failed authentication.
* Session creation.
* Session revocation.
* Password changes.
* MFA changes.
* Role changes.
* Organization membership changes.
* Administrative actions.
* Account disablement.

Security logs and business audit records must remain conceptually distinct.

## Alternatives Considered

### 1. Frontend-controlled authorization

Rejected.

Frontend controls improve user experience but cannot provide a security boundary.

A malicious or modified client can bypass UI restrictions and call backend APIs directly.

### 2. Authentication handled independently by every application

Rejected as the default.

Independent identity implementations would create unnecessary duplication and make cross-product identity management more difficult.

A centralized identity model provides consistency while allowing individual applications to enforce their own resource permissions.

### 3. Pure role checks without explicit permissions

Rejected as the long-term authorization model.

Simple role checks can become difficult to maintain as the number of protected operations grows.

Roles should map to explicit permissions so that authorization requirements remain understandable and auditable.

### 4. Attribute-Based Access Control as the primary model

Not selected as the initial default.

Attribute-based authorization can provide powerful policies, but introducing a comprehensive policy engine before the platform requires it would add unnecessary complexity.

RBAC with explicit contextual checks provides a simpler starting point.

More sophisticated authorization policies may be introduced where justified.

### 5. External identity provider as the complete authorization system

Rejected.

External identity providers may authenticate users, but business authorization depends on Frixel Labs' own organizations, roles, permissions, and resource ownership.

## Consequences

### Positive

* Clear distinction between authentication and authorization.
* Backend-controlled security boundary.
* Consistent identity across applications.
* Explicit organization membership.
* Manageable RBAC model.
* Strong tenant-isolation foundation.
* Supports future MFA and external identity providers.
* Administrative access can receive stronger controls.
* Authorization decisions remain auditable and testable.

### Negative

* Identity becomes an important shared platform capability.
* Authorization logic requires deliberate design.
* RBAC can become complex as the number of roles and permissions grows.
* Multi-tenant authorization adds contextual checks.
* Secure authentication requires ongoing operational maintenance.

### Neutral

This decision does not require every Frixel Labs product to expose identical roles or permissions.

Individual applications may define domain-specific permissions while using the same underlying identity and authorization principles.

## Architectural Impact

This decision establishes the identity and authorization boundary for Frixel Labs.

It directly affects:

* User identity.
* Sessions and tokens.
* API authentication.
* RBAC.
* Organization membership.
* Tenant isolation.
* Administrative access.
* Frontend authentication flows.
* Database access.
* Security auditing.
* Future external identity integrations.

The backend remains authoritative for protected operations.

## Related Architecture

* `docs/01-architecture/01-architecture-overview.md`
* `docs/01-architecture/06-backend-architecture.md`
* `docs/01-architecture/07-frontend-architecture.md`
* `docs/01-architecture/08-data-architecture.md`
* `docs/01-architecture/10-security-architecture.md`
* `docs/01-architecture/11-observability-architecture.md`

## Related ADRs

* ADR-0002: Modular Monolith
* ADR-0004: Backend Architecture
* ADR-0005: PostgreSQL as System of Record
* ADR-0007: API Versioning
* ADR-0010: Infrastructure Strategy

## Review Conditions

This decision should be reconsidered if:

* Frixel Labs requires enterprise identity federation.
* Authentication requirements differ substantially between products.
* RBAC becomes insufficient for the required authorization model.
* Complex resource-level or attribute-based policies become common.
* Stronger tenant-isolation guarantees are required.
* Administrative risk materially increases.
* A dedicated identity platform becomes operationally justified.

Any major change to the identity or authorization model should be documented through a new ADR.

## Decision Summary

Frixel Labs will use a **centralized identity model with backend-controlled authentication and authorization**.

RBAC will provide the primary authorization model, with explicit organization membership and tenant isolation for organization-based applications.

The frontend may participate in authentication flows and user experience, but the backend remains the authoritative security boundary.

> **Authentication establishes identity; authorization establishes authority; the backend enforces both.**
