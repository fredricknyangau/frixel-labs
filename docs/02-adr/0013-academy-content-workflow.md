# ADR-0013: Academy Content Workflow

**Status:** Accepted (decided by Fred 2026-11-06; implementation by agent, pending review)
**Date:** 2026-11-06
**Amended by:** [ADR-0022](0022-academy-management-in-admin.md) (publishing moves to CI and runs are recorded)

## Context

Academy documents (`docs/04-product/academy/07-domain-model-and-delivery-plan.md` §5, and 08 §9 "open decisions") leave open whether lesson content stays Git-managed or moves to a database-backed editor. Course content must be versioned so historical assessment attempts keep their meaning (`01-curriculum-and-roadmaps.md` §6). The company architecture warns against a CMS or dual content systems without need.

Authors for the pilot are engineers. Review needs to be diff-based.

## Decision

Author content as **Markdown with YAML front matter in Git** under `content/academy/`. A **publish command** (CLI in `apps/api`) validates, renders and upserts it into PostgreSQL as **immutable content versions**. **No CMS.**

1. **Validate** every file with **Zod** (front matter, outcomes, questions, quiz-to-outcome mapping, slugs, ordering, prerequisites). Invalid content fails the whole publish; nothing is written.
2. **Render** Markdown to HTML at publish time with **markdown-it** configured `html: false` (raw HTML in Markdown is not passed through), **markdown-it-container** for callouts (`definition`, `warning`, `example`, `tip`, `checkpoint`), and **shiki** for syntax highlighting at publish time (no highlighter shipped to the browser).
3. **Upsert immutable versions.** Each lesson version stores its rendered HTML, outcomes, summary HTML, a **content hash** and the **git sha** it was published from. Re-publishing identical content is a no-op (idempotent). Changed content creates a new version; old versions and the attempts that reference them are never altered.
4. **Serve after access checks only.** The public catalogue exposes metadata, outcomes, prerequisites and syllabus. Lesson bodies, assessments and attempts are served only to authenticated, enrolled learners (inaccessible resources return 404).
5. Draft or unreviewed content is flagged in data (`review_status`) and shown with a visible banner to learners.

### Why rendering to HTML is safe for the web client

Because `html: false` is enforced at publish time and the HTML is produced by our own pipeline (not user input), the web reader may render the API's HTML. This is a deliberate, narrow trust decision; the reader code must reference this ADR next to the render site. Content authors are trusted team members; if authorship opens to others, revisit with HTML sanitisation.

## Alternatives Considered

1. **Headless CMS (e.g. Payload)**: rejected for v1; extra system, dual-source risk, no non-engineer authors yet.
2. **MDX rendered in Next.js**: ties content to web deploys, makes API-side access control and versioned attempts harder, and executes author-supplied components.
3. **Database-backed editor**: justified only with non-engineering authors or frequent changes (07 §5); not yet.

## Consequences

Positive: reviewable diffs, reproducible versions, no runtime Markdown parsing, access control in one place.
Negative: publishing is a CLI step; authors need Git; content and database can drift if someone forgets to publish (the CLI reports what changed).

## Review Conditions

Reconsider if non-engineering authors join, content changes faster than engineers can publish, cohort-specific content is needed, or content needs interactive components.

## Related ADRs

ADR-0005, ADR-0011, ADR-0012
