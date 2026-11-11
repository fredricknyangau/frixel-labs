# ADR-0021: Admin console areas come from a typed product registry

**Status:** Accepted (Fred, 2026-11-11)
**Date:** 2026-11-11
**Extends:** [ADR-0018](0018-admin-ui-placement.md) (admin app), [ADR-0019](0019-staff-authentication-and-permissions.md) (amends its permission map), the product registry in `apps/api/src/modules/platform/products.config.ts`
**Design:** [`docs/04-product/admin/v2/`](../04-product/admin/v2/README.md)

## Context

Admin v1 was built around the Academy. Its navigation is a hard-coded list in `apps/admin/src/config/nav.ts`, while the API already holds a typed product registry (`PRODUCTS`) that drives the Products page. Admin v2 must manage every Frixel product (Academy, Website, Brand, Frixel Connect, KukuFiti) and keep accepting new ones, without editing the console shell each time.

Two products, Frixel Connect and KukuFiti, exist as built software with no users yet. The registry's rule is "list only what exists"; it has no stage for "built, not yet in use".

Navigation that only the frontend knows about also drifts from the permission map that the API enforces.

## Decision

1. **One registry, owned by the `platform` module.** `products.config.ts` becomes the admin-area registry: each product entry also declares its console area (short mono label, ordered nav items, the permission each item needs, and whether the item is available yet with a reason when it is not). A fixed `platform` area (Home, Products, Team & access, Audit log, Settings) is declared alongside it.
2. **Static and typed.** The registry is a TypeScript constant checked at compile time. There is no runtime plugin system, no database table and no per-tenant configuration. Adding a product means one registry entry plus the API module for that product.
3. **Served by the API, filtered by permission.** `GET /api/v1/admin/registry` returns only the areas and nav items the caller's roles may open. The admin app builds its product switcher, sidebar, breadcrumbs and command palette from this response and nothing else. Hiding an item stays a convenience; every endpoint still enforces its own permission.
4. **New stage `pre_launch`.** Meaning: the software exists, nobody uses it yet. Pre-launch areas show a setup checklist and nothing else. They do not get metrics, fake rows or product screens until the first real tenant or user exists.
5. **Personal data is masked by default.** Admin list and detail endpoints return masked emails. A full email is returned only by an explicit, audited reveal endpoint behind a new permission, `academy.pii:reveal`, held by `admin` only. This amends ADR-0019's permission table. It applies Section 41 of the Data Protection Act, 2019 (data minimisation by default).

## Alternatives considered

- **Keep the nav in the frontend (`nav.ts`).** Rejected: two sources of truth for what staff can open, and every new product edits the shell.
- **A runtime plugin or module system.** Rejected as premature for one maintainer and five areas (ADR-0002, ADR-0009).
- **A database-backed registry editable in the console.** Rejected: products change through code and deploys, not data entry; a table adds migrations and an attack surface for no benefit.
- **Leave pre-launch products out of the registry.** Rejected: the maintainer wants one place to see every product's state. `pre_launch` states the truth without inventing activity.

## Consequences

Positive: one place to add a product; navigation cannot offer what the API would refuse; honest states for products without users.
Negative: the registry endpoint is a new API contract that the admin app depends on; the console cannot render its navigation if the API is down (it already cannot render anything else either).
Reversal cost: **low**. The registry is a constant and one controller; the app can fall back to a static list.

## Review conditions

Revisit when there are more than about ten areas, when a second team owns an area, or when per-tenant admin (Frixel Connect) needs areas scoped to a tenant.

## Related ADRs

ADR-0002, ADR-0017, ADR-0018, ADR-0019, ADR-0020
