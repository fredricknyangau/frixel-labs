# Security Architecture

**Path:** `docs/01-architecture/10-security-architecture.md`
**Status:** Active
**Scope:** Frixel Labs platform and applications
**Audience:** Engineering, infrastructure, product, and technical leadership

---

## 1. Purpose

This document defines the security architecture for Frixel Labs applications and supporting infrastructure.

Security is treated as an architectural property rather than a collection of isolated controls. The architecture must protect users, organizations, application data, credentials, infrastructure, and external integrations while remaining practical for the current scale of the company.

The security architecture is designed to support:

* Frixel Labs internal systems
* consultancy applications
* Academy systems
* future SaaS products
* future infrastructure and developer products
* integrations with external providers

The architecture must provide strong security boundaries without introducing unnecessary complexity before the corresponding risk exists.

---

## 2. Security Objectives

The primary security objectives are:

1. Protect confidentiality of sensitive information.
2. Protect integrity of application and business data.
3. Maintain availability of critical services.
4. Prevent unauthorized access.
5. Limit the impact of compromised credentials or components.
6. Maintain clear trust boundaries.
7. Produce sufficient security telemetry for investigation.
8. Support secure recovery after incidents.
9. Minimize collection and retention of sensitive information.
10. Make secure behavior the default implementation path.

The architecture follows:

> **Secure by default, explicit about trust, conservative with sensitive data, and proportional to actual risk.**

---

## 3. Security Principles

### 3.1 Least Privilege

Every user, service, process, database role, and infrastructure component receives only the permissions required for its responsibility.

### 3.2 Defense in Depth

No single security control should be treated as sufficient.

Examples:

```text
Authentication
    ↓
Authorization
    ↓
Input validation
    ↓
Application rules
    ↓
Database constraints
    ↓
Infrastructure isolation
    ↓
Monitoring and audit
```

### 3.3 Explicit Trust Boundaries

Data crossing a trust boundary must be treated as untrusted until validated.

Examples include:

* browser → API
* API → external provider
* uploaded file → application
* webhook provider → API
* user → authenticated application
* application → database
* CI/CD → production infrastructure

### 3.4 Fail Securely

When security-related checks fail, the system should deny access rather than silently downgrade protection.

### 3.5 Minimize Sensitive Data

Do not collect, store, transmit, or log sensitive information unless there is a clear business or operational requirement.

### 3.6 Security at the Boundary

Security controls should exist close to the boundary where untrusted data enters the system.

### 3.7 Observable Security

Security controls must generate sufficient telemetry to detect and investigate abnormal behavior without exposing sensitive information through logs.

---

# 4. Threat Model

Security design begins with realistic threats rather than theoretical maximum protection.

## 4.1 Primary Threat Actors

The architecture considers:

| Threat actor                | Examples                                                    |
| --------------------------- | ----------------------------------------------------------- |
| Unauthenticated attacker    | Internet-based attacker probing public APIs                 |
| Compromised user            | Legitimate account controlled by an attacker                |
| Malicious user              | Authenticated user intentionally abusing permissions        |
| Compromised credential      | Stolen password, token, API key, or session                 |
| Malicious client            | Modified browser, script, or custom API client              |
| Compromised dependency      | Vulnerable or malicious third-party package                 |
| External service compromise | Provider or integration behaving unexpectedly               |
| Infrastructure attacker     | Attempt to access servers, databases, or deployment systems |
| Insider threat              | Unauthorized access by an operator or developer             |

The architecture does not assume that every component is trustworthy simply because it is inside the infrastructure boundary.

---

# 5. Trust Boundaries

The primary trust boundaries are:

```text
                         Internet
                            |
                            v
                    +---------------+
                    | CDN / Edge    |
                    +---------------+
                            |
                       Trust Boundary
                            |
                            v
                    +---------------+
                    | Next.js Web   |
                    +---------------+
                            |
                       Trust Boundary
                            |
                            v
                    +---------------+
                    | NestJS API   |
                    +---------------+
                       /    |    \
                      /     |     \
                     v      v      v
              PostgreSQL  Redis  Object Storage
```

Additional boundaries exist around:

* external payment providers
* email providers
* authentication providers
* webhook sources
* CI/CD systems
* developer workstations
* administrative interfaces

Every boundary must have an explicit security policy.

---

# 6. Authentication

Authentication establishes **who** a user or service is.

Authorization determines **what that identity may do**.

These responsibilities must remain separate.

## 6.1 Authentication Authority

The backend is authoritative for authentication decisions.

The frontend must never independently decide that a user is authorized to perform a protected operation.

```text
Browser
   ↓
Authentication request
   ↓
NestJS
   ↓
Identity verification
   ↓
Authenticated identity
   ↓
Authorization
```

## 6.2 Passwords

Where passwords are used:

* passwords must never be stored in plaintext
* passwords must be hashed using a modern password hashing algorithm
* password comparison must use secure verification mechanisms
* password reset credentials must be short-lived and single-use
* password policies must avoid unnecessary complexity requirements while preventing weak credentials

The exact password hashing implementation should remain replaceable through an authentication abstraction.

## 6.3 Multi-Factor Authentication

MFA is not required for every current application but should be supported where risk justifies it.

Priority should be given to:

* administrative accounts
* infrastructure access
* privileged internal accounts
* financial or sensitive workflows

MFA requirements should increase as the sensitivity of a product increases.

---

# 7. Session and Token Strategy

Authentication state must be designed according to the client and security model rather than applying one mechanism universally.

For browser applications, secure server-managed sessions or appropriately protected authentication cookies are preferred where practical.

For APIs and service-to-service communication, short-lived signed access tokens or equivalent credentials may be used.

Security requirements include:

* short-lived access credentials where appropriate
* secure credential storage
* explicit expiration
* token rotation when required
* revocation strategy for high-risk credentials
* no secrets embedded in frontend bundles
* no long-lived credentials exposed to browser JavaScript unnecessarily

Refresh credentials must receive stronger protection than short-lived access credentials.

---

# 8. Authorization

Authorization must be enforced server-side.

The system should support:

* role-based access control
* resource ownership checks
* organization membership
* administrative privileges
* feature-specific permissions where required

A typical authorization hierarchy is:

```text
User
  ↓
Organization Membership
  ↓
Role
  ↓
Permission
  ↓
Resource / Operation
```

Authorization should be evaluated close to the application use case rather than scattered arbitrarily throughout routers.

---

# 9. Multi-Tenant Isolation

Future Frixel products may serve multiple organizations.

Tenant isolation is therefore an architectural concern.

The application must establish the current organization or tenant from authenticated context and enforce ownership consistently.

Example:

```text
Authenticated User
        |
        v
Organization Membership
        |
        v
Authorized Use Case
        |
        v
Organization-scoped Repository Query
```

A request must never be allowed to select arbitrary tenant identifiers and retrieve another organization's data merely because the identifier is known.

Tenant identifiers supplied by clients are untrusted input.

Database-level isolation mechanisms such as PostgreSQL Row-Level Security may be introduced when risk or product scale justifies defense-in-depth.

Application-level authorization remains mandatory.

---

# 10. API Security

The NestJS application is the primary security boundary for backend business operations.

API security includes:

* authentication
* authorization
* request validation
* rate limiting
* input size limits
* content-type validation
* pagination limits
* safe error responses
* idempotency where required
* replay protection where required
* structured security logging

Protected endpoints must not rely on frontend restrictions.

---

# 11. Input Validation

All externally supplied input is untrusted.

Validation occurs at multiple levels.

```text
External Input
      ↓
Transport Validation
      ↓
DTO Validation (class-validator ValidationPipe)
      ↓
Application Rules
      ↓
Domain Rules
      ↓
Database Constraints
```

Validation must cover:

* types
* required fields
* lengths
* numeric boundaries
* enumerated values
* identifiers
* file metadata
* request size
* business invariants

Validation must not be treated as a substitute for authorization.

A valid request can still be unauthorized.

---

# 12. SQL and Database Security

Database access must follow the backend architecture.

Application code must use parameterized SQL through the repository/infrastructure layer.

Never construct SQL by directly interpolating untrusted user input.

Database security includes:

* private network access
* strong credentials
* separate credentials by environment
* least-privileged database roles
* restricted production access
* encrypted connections where supported
* migration control
* backup protection
* auditability of privileged operations

Database credentials must never be committed to source control.

---

# 13. Secrets Management

Secrets include:

* database credentials
* signing keys
* API keys
* OAuth client secrets
* webhook secrets
* encryption keys
* infrastructure credentials

Secrets must be supplied through secure environment or secret-management mechanisms.

They must not be:

* committed to Git
* embedded in frontend code
* stored in Docker images
* placed in documentation
* written to application logs
* included in error messages

Development credentials must not be reused in production.

As infrastructure maturity increases, a dedicated secrets manager may replace simpler environment-based secret injection.

---

# 14. Encryption

## 14.1 Encryption in Transit

External communication must use TLS.

Sensitive internal connections should also use encryption where practical and supported by the infrastructure.

Expected protected paths include:

```text
Browser → Edge
Edge → Application
Application → PostgreSQL
Application → External Providers
```

## 14.2 Encryption at Rest

Managed infrastructure should provide encryption at rest for:

* PostgreSQL
* object storage
* backups
* infrastructure state containing sensitive information

Application-level encryption for particularly sensitive fields may be introduced where regulatory, business, or threat-model requirements justify it.

Encryption keys must be managed independently from encrypted data.

---

# 15. Personally Identifiable Information

PII must be deliberately identified and minimized.

The application should:

* collect only necessary information
* define ownership of sensitive fields
* restrict access
* avoid unnecessary duplication
* avoid exposing PII through logs
* define retention requirements
* support deletion or anonymization where appropriate

Sensitive information should not automatically become part of:

* application logs
* analytics events
* error traces
* URLs
* frontend telemetry

---

# 16. File Upload Security

Uploaded files are untrusted content.

File upload processing must consider:

* maximum file size
* permitted content types
* filename normalization
* extension validation
* MIME/content validation
* storage isolation
* malware scanning where justified
* authorization before access
* safe download behavior

Files must not be executed as application code.

The recommended model is:

```text
Client
  ↓
Upload Endpoint
  ↓
Validation
  ↓
Optional Malware Scan
  ↓
Object Storage
  ↓
Metadata in PostgreSQL
```

Application servers should not be treated as permanent file storage.

---

# 17. Browser and Frontend Security

The Next.js frontend must follow secure browser application practices.

Controls include:

* HTTPS
* secure cookies where applicable
* appropriate cookie flags
* Content Security Policy where practical
* safe output encoding
* dependency updates
* protection against XSS
* safe handling of redirects
* no secrets in browser bundles
* explicit handling of untrusted HTML

Client-side validation improves user experience but does not replace backend validation.

---

# 18. CORS and CSRF

CORS must be explicitly configured.

The API should not use unrestricted origins merely for convenience.

Production configuration must identify allowed frontend origins.

For cookie-based authentication, CSRF protection must be considered explicitly.

The architecture must avoid relying on CORS as a CSRF defense.

CORS controls browser-origin access.

CSRF protection controls unauthorized state-changing requests made using a user's authenticated browser context.

They solve different problems.

---

# 19. Rate Limiting and Abuse Protection

Rate limiting should protect endpoints according to their risk.

Higher-risk endpoints may require stricter controls, including:

* authentication
* password reset
* login
* OTP operations
* file uploads
* expensive queries
* public submission endpoints
* webhook endpoints

Rate limits should be based on appropriate dimensions such as:

* IP address
* authenticated user
* organization
* endpoint
* API key

Redis may be used as supporting infrastructure when distributed rate limiting is required.

---

# 20. Idempotency and Replay Protection

Operations that can create financial, subscription, provisioning, or other externally visible side effects should support idempotency where necessary.

Typical flow:

```text
Request
   ↓
Idempotency Key
   ↓
Check Existing Operation
   ↓
Execute Once
   ↓
Persist Result
   ↓
Return Stable Result
```

Webhook processing must also be idempotent.

Replay-sensitive operations must use:

* unique event identifiers
* timestamps where appropriate
* signatures
* deduplication
* state validation

---

# 21. Webhook Security

Incoming webhooks are untrusted until verified.

Webhook processing should include:

1. Verify source signature.
2. Validate timestamp/replay window where supported.
3. Validate payload structure.
4. Identify the external event.
5. Check idempotency.
6. Persist required event state.
7. Process business logic.
8. Return the correct response.

Webhook secrets must be stored securely.

Webhook endpoints should not trust a request merely because it comes from a known IP address.

---

# 22. External Service Security

External providers are separate trust domains.

Integrations must use explicit adapters.

Examples include:

* payment providers
* email services
* identity providers
* cloud services
* analytics systems

External responses must be treated as untrusted data.

Failures must be isolated so that a compromised or unavailable provider does not unnecessarily compromise the core application.

---

# 23. Dependency and Supply-Chain Security

Third-party dependencies create part of the application's attack surface.

The engineering process should include:

* pinned or controlled dependency versions
* lock files where appropriate
* dependency vulnerability scanning
* regular dependency updates
* removal of unused dependencies
* review of high-risk packages
* CI checks for known vulnerabilities
* trusted package registries

Dependencies should be evaluated based on actual necessity.

A package should not be introduced merely to avoid implementing a small, well-understood capability.

---

# 24. CI/CD Security

CI/CD systems have privileged access and must therefore be treated as production infrastructure.

Requirements include:

* protected branches
* controlled deployment permissions
* short-lived credentials where supported
* secrets stored outside source code
* dependency and security scanning
* build provenance where practical
* immutable deployment artifacts
* environment separation

Production deployments must not depend on developer-local credentials.

---

# 25. Infrastructure Security

Infrastructure follows the principles defined in `09-infrastructure-architecture.md`.

Key controls include:

* private databases
* deny-by-default network rules
* least-privileged access
* SSH restrictions where SSH exists
* TLS
* secure secrets
* isolated environments
* controlled deployment paths
* backups
* monitoring
* infrastructure-as-code
* restricted production access

Kubernetes, service meshes, dedicated security platforms, and other complex infrastructure are not security requirements by themselves.

Complexity must be justified by actual risk.

---

# 26. Logging and Audit Security

Logs must support operational and security investigation without becoming a source of sensitive-data leakage.

Never log:

* passwords
* access tokens
* refresh tokens
* API secrets
* full payment credentials
* private keys
* unnecessary PII

Security-relevant events should include structured metadata such as:

* timestamp
* actor identity where available
* organization
* request/correlation ID
* operation
* resource
* outcome
* source context where appropriate

Audit records are distinct from ordinary application logs.

---

# 27. Security Testing

Security testing should exist at multiple levels.

### Application

* authentication tests
* authorization tests
* tenant-isolation tests
* validation tests
* CSRF tests where applicable
* file-upload tests
* webhook verification tests
* rate-limit tests

### Database

* permission tests
* migration tests
* constraint tests
* tenant-boundary tests

### Infrastructure

* configuration validation
* network exposure checks
* secret detection
* container/image scanning

### Dependencies

* vulnerability scanning
* dependency review

Security tests should focus particularly on authorization boundaries because authorization failures can expose entire datasets.

---

# 28. Vulnerability Management

Security vulnerabilities should be classified by:

* severity
* exploitability
* exposure
* affected assets
* business impact

Critical production vulnerabilities should receive immediate attention.

Security work should distinguish between:

```text
Immediate containment
        ↓
Root-cause remediation
        ↓
Verification
        ↓
Prevention
```

Dependency vulnerabilities should not automatically trigger indiscriminate upgrades. Compatibility and actual exposure must be evaluated.

---

# 29. Incident Response

A security incident requires a defined response process.

The general lifecycle is:

```text
Detect
  ↓
Triage
  ↓
Contain
  ↓
Investigate
  ↓
Eradicate
  ↓
Recover
  ↓
Review
```

Incident response must preserve relevant evidence.

Production credentials may need to be rotated after suspected compromise.

Post-incident reviews should identify:

* root cause
* impact
* detection effectiveness
* containment effectiveness
* missing controls
* required architecture changes

---

# 30. Backup and Recovery Security

Backups are security-sensitive assets.

They must be:

* access controlled
* encrypted
* isolated from application credentials
* retained according to policy
* monitored
* tested through restoration procedures

A backup that has never been restored successfully should not be considered a proven recovery mechanism.

Recovery procedures must protect against accidental or malicious deletion.

---

# 31. Administrative Access

Administrative access represents elevated risk.

Administrative interfaces must use:

* strong authentication
* explicit authorization
* least privilege
* audit logging
* controlled access
* secure sessions

Highly privileged actions should be identifiable in audit records.

Production access should be granted only when necessary.

---

# 32. Current Security Posture

The current architecture prioritizes:

* HTTPS
* backend-enforced authentication
* backend authorization
* DTO validation (class-validator `ValidationPipe`)
* parameterized SQL
* least-privilege database access
* environment-separated secrets
* private databases
* secure cookies/tokens as appropriate
* CORS restrictions
* rate limiting where needed
* idempotency for side-effecting operations
* webhook verification
* structured security logging
* dependency scanning
* protected CI/CD
* encrypted backups
* tenant isolation at the application layer

The architecture does not currently require:

* Kubernetes
* service mesh
* zero-trust networking platform
* dedicated SIEM
* complex policy engines
* hardware security modules
* microservice-level security boundaries

Those may become appropriate as risk increases.

---

# 33. Near-Term Security Improvements

As Frixel applications move toward production and serve more organizations, priorities include:

1. Formal authentication module.
2. Organization and membership authorization model.
3. Standard permission model.
4. Centralized security event definitions.
5. Secret-management improvement.
6. Dependency vulnerability automation.
7. Automated security checks in CI.
8. Production access controls.
9. Backup restoration testing.
10. Security incident runbook.
11. Tenant-isolation test suite.
12. File upload security controls.

---

# 34. Future Security Capabilities

Future products may require:

* MFA enforcement
* SSO
* enterprise identity providers
* advanced audit trails
* PostgreSQL Row-Level Security
* dedicated secrets management
* key-management services
* advanced fraud detection
* security information and event management
* stronger workload isolation
* dedicated compliance controls
* formal penetration testing
* policy-as-code

These capabilities should be introduced based on product requirements, threat models, regulatory requirements, and actual exposure.

---

# 35. Security Decision Matrix

| Area                | Current                       | Near-Term                      | Future                           |
| ------------------- | ----------------------------- | ------------------------------ | -------------------------------- |
| Authentication      | Application-managed           | Stronger session/MFA support   | SSO/enterprise identity          |
| Authorization       | RBAC + ownership              | Standard permission model      | Advanced policy engine if needed |
| Tenant isolation    | Application enforcement       | Dedicated test coverage        | Optional RLS                     |
| Secrets             | Environment/managed secrets   | Centralized secret management  | Advanced KMS/HSM                 |
| Rate limiting       | Endpoint-based                | Distributed limits             | Advanced abuse detection         |
| Audit               | Structured audit events       | Centralized security events    | Enterprise audit platform        |
| Dependency security | CI scanning                   | Automated remediation workflow | Supply-chain provenance          |
| Monitoring          | Application telemetry         | Security alerting              | SIEM integration                 |
| File security       | Validation + isolated storage | Malware scanning               | Advanced content inspection      |
| Incident response   | Defined lifecycle             | Runbooks                       | Formal security operations       |

---

# 36. Security Architecture Review Triggers

Security architecture must be reviewed when:

* authentication changes
* authorization model changes
* a new external provider is integrated
* sensitive data is introduced
* payment functionality is introduced
* multi-tenancy expands
* file uploads become important
* infrastructure topology changes
* a major dependency is introduced
* a security incident occurs
* regulatory requirements change
* a new public API is exposed

---

# 37. Security ADRs

Security decisions that materially affect architecture should be recorded as ADRs.

Examples:

* authentication mechanism
* session/token strategy
* organization isolation strategy
* authorization model
* secret-management platform
* file scanning architecture
* encryption strategy
* webhook verification model
* MFA adoption
* Row-Level Security adoption

The ADR should document the threat being addressed, alternatives considered, decision, and consequences.

---

# 38. Anti-Patterns

The following are prohibited architectural patterns:

* trusting frontend authorization
* storing plaintext passwords
* logging credentials
* committing secrets
* exposing PostgreSQL publicly without strong justification
* trusting client-supplied organization ownership
* using unrestricted CORS in production
* treating validation as authorization
* trusting webhook payloads without verification
* storing permanent files on application servers
* using one production credential everywhere
* relying on IP allowlists as the only webhook security mechanism
* assuming internal services are automatically trusted
* adding security infrastructure without a corresponding threat

---

# 39. Architectural Principle

Frixel security architecture is:

> **Secure by default, explicit about trust boundaries, strict about authorization, conservative with sensitive data, and proportional to actual risk.**

Security must protect the platform without turning a modular engineering system into an unnecessarily complex security platform.

The preferred progression is:

```text
Strong application boundaries
        ↓
Strong infrastructure boundaries
        ↓
Measured security controls
        ↓
Advanced controls where risk justifies them
```

Security maturity should increase with the sensitivity, scale, and exposure of the systems Frixel builds.
