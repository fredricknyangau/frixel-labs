# Monorepo Structure Diagram

## Purpose

The Monorepo Structure diagram illustrates the physical and logical boundaries of the `frixel-labs` repository. It communicates directory responsibilities, code ownership, reusable package classification, infrastructure boundaries, and strict dependency rules.

## Scope

This diagram represents the repository-level structure.

* **Included:** Top-level directory boundaries (`apps/`, `packages/`, `infra/`, `tooling/`, `scripts/`, `docs/`, `tests/`, `.github/`), application runtimes, package categories, and permitted dependency flows.
* **Excluded:** Granular file listings, individual UI components, function-level code, and specific configuration keys.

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
    subgraph Root["frixel-labs/ (Repository Root)"]
        subgraph Apps["apps/ (Deployable Application Runtimes)"]
            AppWeb["apps/web<br/>Next.js Web Application"]
            AppAPI["apps/api<br/>FastAPI Platform API"]
            AppFuture["apps/future<br/>Future Applications: Customer and Dev"]
        end

        subgraph Packages["packages/ (Reusable Internal Libraries)"]
            PkgFrontend["packages/frontend<br/>UI Primitives & Design System"]
            PkgBackend["packages/backend<br/>Shared Infrastructure Adapters"]
            PkgTypes["packages/types<br/>Shared API & Contract Schemas"]
            PkgConfig["packages/config<br/>Shared Tooling & Build Config"]
        end

        subgraph Infra["infra/ (Infrastructure & Environments)"]
            InfraEnvs["infra/environments/<br/>(dev, staging, production)"]
            InfraDocker["infra/docker/<br/>(Compose & Container Specs)"]
            InfraDatabase["infra/database/<br/>(Init & DB Config)"]
            InfraStorage["infra/storage/<br/>(Storage Bucket Policies)"]
        end

        subgraph Supporting["Supporting & Governance Infrastructure"]
            Tooling["tooling/<br/>Linters, Formatters, Type Checks"]
            Scripts["scripts/<br/>Operations, Migrations, DB Scripts"]
            Tests["tests/<br/>Cross-Boundary & E2E Test Suites"]
            Docs["docs/<br/>Architecture, ADRs, Engineering Specs"]
            GitHub[".github/<br/>Workflows, Actions, CI/CD Gates"]
        end
    end

    %% Dependency Flows
    AppWeb -->|Imports| PkgFrontend
    AppWeb -->|Imports| PkgTypes
    AppWeb -->|Consumes| PkgConfig

    AppAPI -->|Imports| PkgBackend
    AppAPI -->|Imports| PkgTypes
    AppAPI -->|Consumes| PkgConfig

    AppFuture -.->|Imports| PkgTypes
    AppFuture -.->|Imports| PkgFrontend

    %% Runtime Invocation (Network only, never code import)
    AppWeb -->|Network REST Calls - Decoupled Runtimes| AppAPI

    %% Operational Associations (Concrete Nodes)
    GitHub -->|Executes CI and CD Validation| Tooling
    GitHub -->|Builds and Tests| AppWeb
    GitHub -->|Builds and Tests| AppAPI
    InfraDocker -->|Packages Container Image| AppWeb
    InfraDocker -->|Packages Container Image| AppAPI
    Scripts -->|Configures and Provisions| InfraEnvs
    Scripts -->|Initializes and Migrates| InfraDatabase
    Tests -->|Validates End-to-End| AppWeb
    Tests -->|Validates Integration| AppAPI
```

> [!TIP]
> **Diagram Sizing & Interactive Zoom:** This diagram is configured with unconstrained width (`useMaxWidth: false`) and 16px typography for high-resolution legibility. In Markdown previewers (such as VS Code or GitHub), use mouse-wheel zoom (`Ctrl` / `Alt` + scroll) or click to open full-screen pan and zoom.

## Key Relationships

* **Applications to Packages (`apps/` → `packages/`):** Applications are deployable runtimes that consume shared packages. `apps/web` consumes frontend UI primitives and shared schemas. `apps/api` consumes backend infrastructure abstractions and contract types.
* **Prohibited Upward Dependency (`packages/` ↛ `apps/`):** Shared packages must never import code or configuration from deployable applications. Packages must remain modular, decoupled, and reusable across multiple applications.
* **Cross-Application Boundary (`apps/web` ↛ `apps/api`):** The web application and backend API live in the same repository for atomic changes and tooling consistency, but they interact exclusively over network contracts (REST over HTTPS). Neither application imports code directly from the other.
* **Infrastructure and Tooling:** `infra/` defines operational topology and environment definitions. `.github/` enforces continuous integration across all workspaces.

## Architectural Notes

* **One Repository, Explicit Boundaries:** The monorepo strategy brings cohesive standards without creating an undifferentiated code dump. Folders represent strict architectural boundaries.
* **No `common/` Dumping Ground:** Shared functionality is strictly categorized into specific domain packages (`frontend`, `backend`, `types`, `config`) with explicit responsibilities. Arbitrary utility dumps (`utils.py`, `helpers.ts`) are prohibited.
* **Testing Organization:** Unit and module tests live directly alongside their application or package source code. The root `tests/` directory is reserved exclusively for cross-boundary integration and end-to-end user journey suites.

## Related Architecture

* `../03-architecture-principles.md`
* `../04-monorepo-architecture.md`
