---
name: implement-feature
description: Implement an approved Frixel Labs feature with focused production-quality changes and verification. Use after scope and architecture are clear.
---

# Implement an approved feature

1. Read `AGENTS.md`, relevant scoped rules, ADRs, and the approved plan.
2. Inspect Git status, affected files, manifests, and existing patterns.
3. Confirm the change is within approved scope; ask before consequential architecture changes.
4. Implement the smallest coherent vertical slice.
5. Add or update tests for normal, boundary, and failure behavior.
6. Run relevant existing checks. Never invent commands or claim unrun checks passed.
7. Inspect the complete diff for unrelated edits, secrets, generated churn, and regressions.
8. Report changed files, behavior, checks, limitations, and remaining risks.
9. Do not commit, push, deploy, or perform destructive operations unless explicitly asked.
