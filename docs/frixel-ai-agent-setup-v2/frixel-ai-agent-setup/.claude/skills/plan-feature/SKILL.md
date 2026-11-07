---
name: plan-feature
description: Inspect and plan a non-trivial Frixel Labs feature before implementation. Use when requirements are ambiguous, changes cross modules, or architecture and data decisions are involved.
---

# Plan a feature

1. Read root `AGENTS.md`, relevant ADRs, product docs, and current implementation.
2. Inspect Git status and preserve existing user changes.
3. Identify user outcome, scope, non-goals, affected modules, data/API changes, security implications, and operational impact.
4. Separate existing behavior from proposed behavior.
5. Offer the smallest viable implementation and alternatives with trade-offs.
6. Define tests and verification using commands that exist in package manifests.
7. List assumptions and unresolved decisions.
8. Do not edit files during planning unless the user explicitly requests a plan-plus-implementation workflow.
