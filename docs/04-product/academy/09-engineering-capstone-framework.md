# 09 - Engineering Capstone Framework

**Status:** Proposed product requirement  
**Priority:** P1 foundation for path graduation; delivery follows the first reliable lesson loop

## 1. Purpose

Every complete Frixel Academy learning path should culminate in a meaningful product or engineering artefact appropriate to the learner's level. For software-engineering paths, learners must take a product through an iterative Software Development Life Cycle (SDLC), ship a usable release, and demonstrate that they understand and can maintain what they built.

A repository, tutorial clone, quiz score, or deployed URL alone is not sufficient evidence of engineering competence.

## 2. Graduation outcome

A graduate should be able to:

- identify and investigate a real or realistic user problem;
- define scope, requirements, constraints, and acceptance criteria;
- design an appropriate solution and explain trade-offs;
- use version control and a disciplined development workflow;
- implement the solution incrementally;
- test and diagnose defects;
- deploy to an appropriate environment;
- observe, maintain, and improve the release;
- explain the product, architecture, decisions, limitations, and use of AI assistance.

Do not imply that capstone completion guarantees employment, commercial success, security certification, or production readiness for every workload.

## 3. SDLC stages and evidence

The SDLC is iterative. The learner may revisit earlier stages when evidence or feedback changes the problem or design.

| Stage | Learner work | Required evidence |
|---|---|---|
| 1. Discovery | Identify users, problem, context, existing alternatives, and constraints. | Problem statement, target-user description, discovery notes, validation assumptions. |
| 2. Requirements | Define functional/non-functional requirements, user stories, acceptance criteria, MVP scope, and exclusions. | Prioritised backlog, acceptance criteria, scope decision. |
| 3. Design | Design user flows, data model, API contracts, architecture, security and operational approach as appropriate. | Architecture diagram, schema/design artefacts, key technical decisions. |
| 4. Development | Set up repo, branch/commit workflow, implement vertical slices, review changes, document setup. | Git history, working increments, README, code and review evidence. |
| 5. Verification | Test behaviour and quality, reproduce/fix defects, review security and performance proportionately. | Test plan, automated test results, defect log, quality checklist. |
| 6. Release | Configure production environment, secrets, migrations, domain/TLS, CI/CD and rollback approach as appropriate. | Deployed URL or release artefact, deployment notes, release record. |
| 7. Operations | Observe health, inspect logs, back up data, respond to an issue, and maintain the release. | Monitoring/log evidence, backup/recovery note, incident or maintenance record. |
| 8. Evaluation | Demonstrate product, explain trade-offs, respond to a change/debug prompt, and plan improvements. | Demo, technical walkthrough, reflection, next-iteration backlog. |

The capstone must not force a heavyweight process on a small project. The learner should demonstrate proportionate engineering judgement, not produce paperwork for its own sake.

## 4. Project levels

| Level | Scope | Expected delivery |
|---|---|---|
| Foundation | Small, bounded application or tool with clear inputs/outputs. | Requirements, Git workflow, basic tests, usable deployment or runnable package, explanation. |
| Intermediate | Multi-feature application with persistence, API/UI integration, authentication where appropriate, and external dependencies. | Data/system design, automated tests, secure configuration, deployment, basic monitoring and maintenance. |
| Advanced | Product with meaningful domain complexity, reliability/security/performance constraints, and operational considerations. | Architecture trade-offs, threat/performance analysis, CI/CD, observability, backup/recovery, incident response and iterative improvement. |

The complexity changes by level; the expectation that the learner owns the lifecycle does not.

## 5. Tool and platform decisions

Learners must explain why they selected their tools and platforms. They should consider:

- functional and technical requirements;
- supported languages, runtimes, databases, and deployment model;
- operational complexity and learner capability;
- cost, free-tier limits, and likely usage;
- security, secrets, identity, and data residency where relevant;
- reliability, backups, observability, and support;
- portability, lock-in, and migration effort;
- accessibility and availability on the learner's device/network.

The course may prescribe a supported reference stack for reproducibility. Learners should still understand alternatives and the reasons for the recommendation. See [10 - Engineering tools and platform selection](10-engineering-tools-and-platform-selection.md).

## 6. Suggested reference workflow

```text
Problem brief
  → discovery and scope
  → requirements and acceptance criteria
  → architecture and data design
  → repository and development workflow
  → vertical-slice implementation
  → automated and manual verification
  → release candidate
  → deployment
  → monitoring and maintenance
  → demonstration and iteration
```

Use Git issues/projects or an equivalent lightweight board. Use pull requests and code review when working in a team or when the course milestone benefits from review. Avoid requiring enterprise ceremony for an individual beginner project.

## 7. Assessment rubric

Score each dimension on a four-level scale: 1 = insufficient evidence, 2 = developing, 3 = competent for the path level, 4 = strong and well justified. Set path-specific pass thresholds before the learner starts.

| Dimension | What reviewers evaluate |
|---|---|
| Problem understanding | Clear problem, user, constraints, and scope. |
| Requirements | Testable requirements and sensible prioritisation. |
| Design judgement | Appropriate architecture/data design and explained trade-offs. |
| Implementation | Working, understandable, maintainable solution. |
| Verification | Relevant tests, defect diagnosis, and quality reasoning. |
| Security and privacy | Proportionate handling of identity, secrets, inputs, and data. |
| Release | Reproducible deployment and safe configuration. |
| Operations | Ability to inspect behaviour, handle failure, and maintain the product. |
| Ownership and explanation | Learner can explain, debug, and make a change to their own work. |
| Reflection | Honest limitations, lessons, and prioritised next steps. |

A critical safety/security defect or inability to explain core submitted work should trigger revision even if the application appears to work. Reviewers must provide actionable feedback and a resubmission path.

## 8. AI use and authorship

AI assistance is permitted where the path policy allows it, but learners must disclose meaningful use and remain responsible for the result. The final review should include questions or a small change that verifies the learner understands the submitted system. Some exercises may deliberately prohibit AI assistance to measure unaided skill; such restrictions must be clearly stated in advance.

## 9. Evidence and review workflow

The learner submits structured evidence at each milestone. Initially, evidence can be links and files rather than deep integrations:

- repository URL and selected commit/PR links;
- requirements and design artefacts;
- test output or CI run;
- deployed URL and release notes;
- operational evidence with sensitive information redacted;
- demo recording or live walkthrough;
- reflection and AI-use disclosure.

A reviewer accepts, requests revision, or records a justified exception. Preserve review history and rubric feedback. Do not collect production secrets, personal data of real users, or unredacted sensitive logs as assessment evidence.

## 10. Graduation checklist

- [ ] Problem and intended users are clearly defined.
- [ ] Requirements, acceptance criteria, and MVP scope are documented.
- [ ] Design decisions and trade-offs are explained.
- [ ] Source control history shows meaningful work.
- [ ] The product meets its stated acceptance criteria.
- [ ] Relevant tests have been run and results are available.
- [ ] Security and privacy basics are addressed for the project level.
- [ ] Product is deployed or packaged for its intended use.
- [ ] Release and configuration are documented without exposing secrets.
- [ ] Learner can inspect, explain, and modify their own work.
- [ ] Maintenance, limitations, and next steps are discussed.

## 11. Delivery recommendation

Start with one capstone definition attached to one pilot path. Run the review process manually with a small number of learners. Only build repository integrations, automated code execution, sophisticated rubric tooling, or mentor marketplaces after the manual workflow demonstrates recurring demand.
