---
name: review-change
description: Perform a read-only, evidence-based review of a Frixel Labs code change or Git diff. Use before merge or when asked to audit implementation quality.
---

# Review a change

This is a read-only review. Do not edit files, stage changes, commit, or fix findings.

1. Inspect Git status and the full diff, including untracked files when relevant.
2. Read the affected code and surrounding call paths; do not review a diff in isolation.
3. Check correctness, security, authorization, data integrity, concurrency, error handling, performance, accessibility, and test coverage as relevant.
4. Verify claims against actual code and package scripts.
5. Report findings by severity, each with file/line reference, impact, and a concrete remediation.
6. Distinguish confirmed defects from questions and optional improvements.
7. State what you did not verify.
