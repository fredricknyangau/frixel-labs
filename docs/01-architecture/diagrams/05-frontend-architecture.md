# Frontend Architecture Diagram

## Purpose

The Frontend Architecture diagram illustrates the internal structure, component rendering model, route organization, and data-fetching boundaries of the primary Next.js Web Application (`apps/web`). It visualizes how user interactions flow through Server Components, Client Components, and typed API clients down to the FastAPI Platform API and external content sources.

## Scope

This diagram represents a Level 3 (Component) architectural view of the frontend application.

* **Included:** Browser runtime, Next.js App Router boundaries, layout hierarchy, Server Components (default), Client Components (interactive), design system consumption, dual content integration (editorial vs. transactional data), and typed API communication.
* **Excluded:** Backend internal database schemas, low-level CSS token definitions, and infrastructure host machines.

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
    subgraph Browser["User Browser / Client"]
        BrowserDOM["Browser DOM & Window"]
        ClientState["Client State & Forms<br/>(Local React State)"]
    end

    subgraph FrontendApp["Next.js Web Application (apps/web)"]
        subgraph AppRouter["Next.js App Router & Layout Boundaries"]
            RootLayout["Root Layout<br/>(Global Providers, Metadata, SEO)"]
            PublicLayout["Public Layout<br/>(/, /services, /work, /about, /contact)"]
            AcademyLayout["Academy Layout<br/>(/academy/programs, /academy/learning)"]
            DocsLayout["Documentation Layout<br/>(/docs, /blog)"]
            PortalLayout["Portal Shell Layout<br/>(/portal/... - Near-term / Future)"]
        end

        subgraph ComponentModel["Component Architecture"]
            subgraph ServerComponents["Server Components (Default)"]
                PageShells["Route Page Shells"]
                ContentBlocks["Static Content & Article Presenters"]
                ServerDataFetch["Server-Side Data Fetchers"]
            end

            subgraph ClientComponents["Client Components ('use client' - Interactive)"]
                InteractiveForms["Interactive Forms & Form Feedback<br/>(Consultation, Academy Applications)"]
                NavigationUI["Responsive Navigation & Menus"]
                InteractiveWidgets["Modals, Tabs & Interactive State"]
            end

            subgraph DesignSystem["Design System (packages/frontend)"]
                UIPrimitives["Frixel UI Primitives<br/>(Buttons, Inputs, Cards, Layouts)"]
            end
        end

        subgraph DataAndContent["Data Access & Content Layer"]
            TypedAPIClient["Typed API Client<br/>(Fetch wrapper, Headers, Auth Token)"]
            FeatureAPIs["Feature API Modules<br/>(Consultation API, Academy API)"]
            ContentEngine["Editorial Content Engine<br/>(File-based MDX / CMS Integration)"]
        end
    end

    subgraph BackendSystem["Backend Platform & External Content"]
        FastAPI["FastAPI Platform API<br/>(/api/v1/...)"]
        EditorialSource["Editorial Content Store<br/>(File-based MDX / Headless CMS)"]
    end

    %% User Interaction Flow
    BrowserDOM -->|User Interaction and Events| InteractiveForms
    BrowserDOM -->|Navigation Requests| RootLayout

    %% Layout to Route Pages
    RootLayout --> PublicLayout
    RootLayout --> AcademyLayout
    RootLayout --> DocsLayout
    RootLayout --> PortalLayout

    PublicLayout --> PageShells
    AcademyLayout --> PageShells
    DocsLayout --> PageShells
    PortalLayout --> PageShells

    %% Server Components to Client Components Composition
    PageShells --> ServerDataFetch
    PageShells --> ContentBlocks
    PageShells -->|Embeds Isolated| InteractiveForms
    PageShells -->|Embeds Isolated| NavigationUI
    PageShells -->|Embeds Isolated| InteractiveWidgets

    %% Component styling via Design System
    InteractiveForms --> UIPrimitives
    NavigationUI --> UIPrimitives
    ContentBlocks --> UIPrimitives

    %% Data Fetching Paths
    ServerDataFetch --> FeatureAPIs
    InteractiveForms -->|Client Submissions| FeatureAPIs
    FeatureAPIs --> TypedAPIClient
    ContentBlocks --> ContentEngine

    %% External Network Contracts
    TypedAPIClient -->|HTTPS REST Contracts| FastAPI
    ContentEngine -->|Reads Editorial Content| EditorialSource

    %% Local State Feedback
    InteractiveForms --> ClientState
    end
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Server Components by Default:** Page shells, static text, layout framing, and initial data fetching are executed on the server as Server Components. This minimizes JavaScript bundle sizes, improves First Contentful Paint (FCP), and guarantees excellent SEO across public marketing and documentation pages.
* **Targeted Client Components:** The `'use client'` directive is restricted to interactive UI boundaries that genuinely require browser execution: user input forms, active navigation dropdowns, modal dialogs, and dynamic filter controls.
* **Separation of Content Paths:** The frontend maintains a strict distinction between **editorial content** (marketing pages, guides, documentation, blog posts read via file-based MDX or headless CMS) and **transactional business data** (consultation leads, learner applications, user sessions fetched via the typed API client from FastAPI).
* **UI Design System Consumption:** Feature components and layouts compose reusable UI primitives imported from `packages/frontend`, guaranteeing visual and behavioral consistency.

## Architectural Notes

* **Single Application Strategy:** Frixel operates one unified Next.js application initially rather than fragmented micro-frontends. Clear route groups and layout hierarchies provide maintainability without deployment overhead.
* **No Direct Database Access:** The frontend never connects directly to PostgreSQL or backend internal infrastructure. All operations pass through validated REST API contracts.
* **Backend is Authoritative for Security:** While forms provide client-side feedback for improved user experience, all business rules, authorization checks, and validation invariants are strictly enforced server-side by the FastAPI Platform API.

## Related Architecture

* `../05-application-architecture.md`
* `../06-backend-architecture.md`
* `../07-frontend-architecture.md`
* `../10-security-architecture.md`
