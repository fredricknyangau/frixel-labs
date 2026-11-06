# 10 - Engineering Tools and Platform Selection

**Status:** Proposed curriculum and product requirement  
**Priority:** P1 for the first technical path; expand by discipline

## 1. Purpose

Frixel Academy must teach learners how to select, configure, use, and evaluate engineering tools and platforms. It should not simply prescribe a fashionable tool list or make learners dependent on one vendor.

The goal is platform literacy: understand the problem a tool solves, its operational model, limitations, cost, alternatives, and exit path.

## 2. Platform categories and examples

These are examples, not mandatory endorsements or permanent vendor choices.

| Activity | Example tools/platforms | Competencies to teach |
|---|---|---|
| Planning and issue tracking | GitHub Projects, GitLab Issues, Linear, Jira | Backlog, issue quality, milestones, prioritisation, workflow. |
| Product and interface design | Figma, Penpot, paper sketches | User flows, wireframes, prototypes, design handoff. |
| Version control and collaboration | Git, GitHub, GitLab | Commits, branches, pull requests, reviews, conflicts, releases. |
| Development environment | VS Code, terminal, language toolchains | Editor configuration, debugging, extensions, shell, environment isolation. |
| API exploration and testing | Postman, Insomnia, curl, HTTPie | HTTP, environments, auth, request/response inspection, test collections. |
| Relational data | PostgreSQL, SQLite | Data modelling, SQL, constraints, transactions, indexes, backups. |
| Containers | Docker, Docker Compose | Images, containers, volumes, networks, reproducible environments. |
| Application hosting | Render, Fly.io, Railway, VPS providers | Runtime, build/release, environment variables, networking, service limits. |
| Cloud infrastructure | AWS, Azure, Google Cloud | IAM, networking, managed services, cost, reliability, shared responsibility. |
| CI/CD | GitHub Actions, GitLab CI | Automated checks, build pipelines, deployment gates, secrets. |
| Monitoring and error tracking | Sentry, provider logs/metrics, OpenTelemetry-compatible tools | Logs, metrics, traces, alerts, incident triage. |
| Documentation | Markdown, repository docs, OpenAPI | Reproducible setup, API contracts, architecture decisions, runbooks. |

Tool choice depends on the course, learner environment, product requirements, pricing, and availability. Keep examples current and revalidate vendor free tiers, pricing, and feature limits before publishing.

## 3. Platform selection rubric

Before selecting a platform, learners should answer:

1. What requirement does it satisfy?
2. What alternatives could satisfy the same requirement?
3. Does it support the required runtime, region, database, and integration model?
4. What is the expected cost now and at a plausible next usage level?
5. What operational work remains the learner's responsibility?
6. How are identity, secrets, data, backups, and access controlled?
7. How will the system be monitored and recovered?
8. What are the availability, support, and service-limit assumptions?
9. How portable is the application and its data?
10. What is the migration or exit plan?

Learners should record a short decision with the chosen option, alternatives considered, reasons, known limitations, and review trigger. Do not require a heavyweight architecture decision record for every small tool choice.

## 4. Example: choosing a deployment model

For a small FastAPI service, a managed application platform may reduce initial server operations. A virtual private server can teach Linux administration, reverse proxies, Docker, firewalling, backups, and patching but transfers more operational responsibility to the learner. A major cloud platform offers a broader set of managed services and IAM/networking capabilities but can introduce cost and configuration complexity.

The correct choice depends on the learning outcome and product requirements. Do not force a beginner to use Kubernetes or a complex cloud topology to deploy a small application.

## 5. Reference stack for a backend engineering path

A coherent reference stack may use:

- Linux or a supported desktop OS with a documented terminal workflow;
- Git and a hosted Git provider;
- VS Code or another supported editor;
- Python and a supported virtual-environment workflow;
- FastAPI for HTTP API development;
- PostgreSQL for relational persistence;
- Docker Compose for reproducible local dependencies;
- pytest for automated tests;
- a managed host or VPS selected according to the capstone's operational learning goals;
- CI automation for repeatable checks and deployment where appropriate.

This is a reference implementation for a backend path, not a requirement for every Academy course.

## 6. Developer machine onboarding

Every setup guide must include:

- supported OS/version and tested tool versions;
- prerequisites and expected resource usage;
- safe installation sources and commands;
- verification commands and expected output;
- project-specific configuration;
- troubleshooting for common failures;
- update and removal guidance;
- a clear “done” condition.

Where possible, teach learners to verify versions and inspect configuration rather than blindly running copied commands. Never ask learners to paste secrets into course content, chat, issue trackers, or screenshots.

## 7. Teaching tool choice in the capstone

The learner should submit a short tool/platform decision record during design or release planning. Assess the quality of the reasoning, not whether the learner selected Frixel's favourite vendor. A reasonable choice with explicit trade-offs is better than an expensive or complex choice made without justification.

## 8. Governance

- Assign a content owner to each tool guide.
- Record tested versions and last verification date.
- Recheck pricing/free-tier claims before publication and periodically thereafter.
- Prefer vendor documentation for installation, security, limits, and pricing.
- Provide a fallback path when a vendor is unavailable or unsuitable for a learner.
- Avoid vendor lock-in in core curriculum outcomes; teach transferable concepts.
