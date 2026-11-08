# Data Architecture Diagram

## Purpose

The Data Architecture diagram communicates the conceptual data organization of Frixel Labs. It defines domain data ownership within the primary PostgreSQL database, highlights major entity groups and cross-domain relationships, and establishes clear boundaries between transactional business data, binary object assets, ephemeral cache stores, and editorial content.

## Scope

This diagram represents a Level 3 (Data / Conceptual Persistence) architectural view.

* **Included:** Primary PostgreSQL database as the system of record, domain ownership boundaries (`Identity`, `Organizations`, `Consultancy`, `Academy`, `Projects`, `Content`, `Platform`), entity groupings, Object Storage for uploaded binary assets, Redis for ephemeral caching, and database migrations.
* **Excluded:** Physical column definitions, SQL DDL types, index specifications, and temporary testing fixtures.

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
    subgraph PrimaryStore["Authoritative System of Record: PostgreSQL"]
        subgraph IdentityDomain["Identity Domain"]
            Users["Users<br/>(id, email, password_hash, status)"]
            Sessions["Sessions / Credentials<br/>(token_hash, expires_at)"]
        end

        subgraph OrgDomain["Organizations Domain"]
            Orgs["Organizations<br/>(id, name, slug)"]
            Memberships["Memberships<br/>(user_id, org_id, role)"]
            RolesPermissions["Roles & Permissions<br/>(access policies)"]
        end

        subgraph AcademyDomain["Academy Domain"]
            Courses["Courses & Programs<br/>(id, title, slug, metadata)"]
            Lessons["Lessons & Modules<br/>(course_id, order, content_ref)"]
            AcademyApps["Academy Applications<br/>(user_id, program_id, status)"]
            Enrollments["Enrollments & Progress<br/>(user_id, course_id, state)"]
        end

        subgraph ConsultancyDomain["Consultancy Domain"]
            Leads["Leads & Inquiries<br/>(contact details, interest)"]
            Consultations["Consultation Requests<br/>(org_id / user_id, status)"]
            Engagements["Consulting Engagements<br/>(client_id, scope, status)"]
        end

        subgraph ProjectsDomain["Projects Domain"]
            Projects["Projects<br/>(org_id, title, status)"]
            Deliverables["Deliverables<br/>(project_id, file_ref, approval)"]
            ProjectAccess["Project Access Rules<br/>(org_id, user_id, permissions)"]
        end

        subgraph ContentDomain["Content Domain (Metadata & Structured)"]
            ArticlesMeta["Articles & Guides Metadata<br/>(slug, author_id, tags)"]
            Categories["Content Categories & Tags<br/>(taxonomy)"]
        end

        subgraph PlatformDomain["Platform Domain"]
            AuditEvents["Audit Events (Append-Only)<br/>(actor_id, action, resource, timestamp)"]
            Notifications["Notifications Dispatch Queue<br/>(recipient_id, channel, status)"]
        end
    end

    subgraph AuxiliaryStores["Specialized Supporting Data Stores"]
        ObjectStorage[("Object Storage<br/>Documents, Resumes, Media Assets")]
        RedisStore[("Redis<br/>Ephemeral Cache, Rate Limits, Locks")]
        ContentStore[("Editorial Content Store<br/>File-based MDX or Headless CMS")]
    end

    subgraph Governance["Data Governance & Migrations"]
        Migrations["Prisma Migrate<br/>(Reviewed, Forward-Only SQL)"]
    end

    %% Referential Relationships across Domains
    Users -->|1:N| Memberships
    Orgs -->|1:N| Memberships
    Memberships --> RolesPermissions

    Users -->|Applies| AcademyApps
    AcademyApps -->|Enrolls into| Enrollments
    Courses -->|Contains| Lessons
    Enrollments -->|Tracks Progress in| Courses

    Orgs -->|Owns| Consultations
    Consultations -->|Initiates| Engagements
    Engagements -->|Associated with| Projects
    Projects -->|Contains| Deliverables

    Users -.->|Performs Actions Recorded in| AuditEvents
    Users -.->|Receives| Notifications
    Users -->|Authors| ArticlesMeta

    %% Cross-Store References
    Deliverables -->|References storage_key| ObjectStorage
    AcademyApps -->|Resume and Document storage_key| ObjectStorage
    ArticlesMeta -->|Content Body linked by slug| ContentStore
    Courses -.->|Caches Read Models| RedisStore
    Sessions -.->|Fast Session Verification| RedisStore

    %% Governance Flow (Concrete Domain Entities)
    Migrations -->|Applies DDL Schema Migrations| Users
    Migrations -->|Applies DDL Schema Migrations| Orgs
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **PostgreSQL as Source of Truth:** All transactional records, business entities, authorization relationships, and administrative state reside exclusively in PostgreSQL.
* **Domain Data Ownership:** Each domain owns its tables and data lifecycle:
  * `Identity` owns user credentials and sessions.
  * `Organizations` owns multi-tenant organization context, memberships, and role mappings.
  * `Academy` owns educational programs, student applications, enrollments, and progress.
  * `Consultancy` owns inbound leads, consultation requests, and engagement contracts.
  * `Projects` owns client projects, deliverable milestones, and access permissions.
  * `Platform` owns immutable, append-only security and operational audit logs.
* **Object Storage for Binary Blobs:** Files, customer documents, and Academy submission attachments are stored in Object Storage. PostgreSQL stores only the metadata (file size, MIME type, checksum, owner ID, and opaque `storage_key`).
* **Non-Authoritative Auxiliary Stores:** Redis provides ephemeral acceleration (cache hit/miss, token rate limits) but never stores primary business truth. Editorial articles and documentation bodies reside in the content engine (MDX/CMS), referenced by metadata in PostgreSQL.

## Architectural Notes

* **Single Database Deployment:** The modular monolith initially shares a single PostgreSQL database instance to simplify deployments, backups, and local development. Logical schemas and domain ownership enforce strict boundaries.
* **Relational Integrity and Constraints:** Referential integrity is preserved using foreign keys and unique constraints (e.g., uniqueness of active organization memberships), preventing data corruption.
* **Deterministic Migrations:** All schema modifications are version-controlled, reviewed, and deployed using Prisma Migrate (SQL generated with `--create-only`, reviewed and hand-edited, applied with `migrate deploy`) following an expand-and-contract strategy to prevent application downtime.
* **Defense-in-Depth Multi-Tenancy:** Multi-tenancy is enforced primarily at the application query layer via explicit `organization_id` scoping, with PostgreSQL Row-Level Security (RLS) available as a defense-in-depth control.

## Related Architecture

* `../06-backend-architecture.md`
* `../08-data-architecture.md`
* `../10-security-architecture.md`
