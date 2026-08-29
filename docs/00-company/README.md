# Frixel Labs - Company Documentation

**Document ID:** FRX-COMP-README
**Version:** 1.0.0
**Status:** Foundational
**Owner:** Executive Leadership
**Last Updated:** August 2026

---

# 1. Purpose

The `00-company/` directory contains the foundational documentation that defines Frixel Labs as an organization.

These documents establish:

- company identity
- mission
- vision
- purpose
- values
- engineering philosophy
- product strategy
- strategic roadmap

This directory should be understood before making decisions that affect the broader direction of Frixel Labs.

---

# 2. Document Hierarchy

The company documentation follows this hierarchy:

```text
Company Blueprint
       │
       ├── Mission / Vision / Purpose
       │
       ├── Core Values
       │
       ├── Engineering Philosophy
       │
       ├── Product Strategy
       │
       └── Roadmap
```

Each document answers a different question.

| Document                    | Primary Question                    |
| --------------------------- | ----------------------------------- |
| `blueprint.md`              | What is Frixel Labs?                |
| `mission-vision-purpose.md` | Why does Frixel exist?              |
| `core-values.md`            | How should Frixel behave?           |
| `engineering-philosophy.md` | How should Frixel engineer?         |
| `product-strategy.md`       | What should Frixel offer and build? |
| `roadmap.md`                | How should Frixel evolve?           |

---

# 3. Source of Truth

`blueprint.md` is the highest-level company document.

Other documents should remain consistent with it.

If a conflict is discovered:

1. Identify the conflict.
2. Determine which document is outdated.
3. Update the lower-level document where appropriate.
4. If the company strategy itself has changed, update the blueprint deliberately.
5. Record significant strategic changes.

Do not silently create conflicting definitions across documents.

---

# 4. Current Company Position

Frixel Labs is currently focused on three primary areas:

```text
Frixel Labs
│
├── Engineering
│
├── Consulting
│
└── Academy
```

These represent the current company.

The following are future directions rather than current primary offerings:

```text
Future
│
├── Open Source Ecosystem
├── SaaS Products
├── AI Products
├── Developer Tools
└── Infrastructure Products
```

Documentation must preserve this distinction.

---

# 5. Current Document Set

## `blueprint.md`

Defines the complete company foundation.

It establishes:

- identity
- mission
- vision
- purpose
- business model
- strategic positioning
- company values
- engineering philosophy
- current vs future direction

This is the primary strategic reference.

---

## `mission-vision-purpose.md`

Defines the enduring statements describing:

- why Frixel exists
- what Frixel does
- what Frixel intends to become

These statements should change infrequently.

---

## `core-values.md`

Defines expected organizational behavior.

It establishes the principles that should influence:

- hiring
- leadership
- engineering
- consulting
- Academy
- collaboration
- customer relationships

---

## `engineering-philosophy.md`

Defines the company's approach to engineering.

It establishes principles for:

- architecture
- technology selection
- reliability
- security
- testing
- documentation
- technical debt
- observability
- maintainability

Detailed implementation standards belong in the engineering documentation.

---

## `product-strategy.md`

Defines the relationship between:

- engineering
- consulting
- Academy
- content
- open source
- future products

It also establishes the conditions under which a capability should become a product.

---

## `roadmap.md`

Defines Frixel's strategic evolution.

It describes the progression from:

```text
Foundation
    ↓
Engineering Capability
    ↓
Consulting & Delivery
    ↓
Academy & Knowledge
    ↓
Open Source & Community
    ↓
Product Validation
    ↓
Products
```

The roadmap is directional rather than a detailed project schedule.

---

# 6. How to Use These Documents

Before starting a new initiative, determine which company-level question it relates to.

### Identity Question

"What is Frixel?"

Read:

```text
blueprint.md
```

### Strategic Question

"Why are we doing this?"

Read:

```text
mission-vision-purpose.md
roadmap.md
```

### Cultural Question

"How should we behave?"

Read:

```text
core-values.md
```

### Engineering Question

"How should we build this?"

Read:

```text
engineering-philosophy.md
```

Then consult:

```text
01-architecture/
02-adr/
03-engineering/
```

### Product Question

"Should we build or offer this?"

Read:

```text
product-strategy.md
```

Then create appropriate product documentation.

---

# 7. What Does Not Belong Here

The `00-company/` directory should not become a general-purpose documentation dump.

The following belong elsewhere:

### Architecture

```text
01-architecture/
```

### Architectural Decisions

```text
02-adr/
```

### Engineering Standards

```text
03-engineering/
```

### Product Requirements

Product-specific documentation.

### Operations

Infrastructure and operational documentation.

### Project Documentation

Project-specific repositories or project documentation.

### Marketing Copy

Public-facing website and marketing documentation.

---

# 8. Relationship to the Rest of `/docs`

The documentation hierarchy is:

```text
docs/
│
├── 00-company/
│   ├── README.md
│   ├── blueprint.md
│   ├── mission-vision-purpose.md
│   ├── core-values.md
│   ├── engineering-philosophy.md
│   ├── product-strategy.md
│   └── roadmap.md
│
├── 01-architecture/
│
├── 02-adr/
│
├── 03-engineering/
│
├── 04-api/
│
├── 05-security/
│
├── 06-devops/
│
├── 07-product/
│
├── 08-design/
│
├── 09-academy/
│
├── 10-developer-relations/
│
├── 11-operations/
│
└── 12-reference/
```

The numbered structure represents increasing implementation specificity.

```text
00 Company
   ↓
01 Architecture
   ↓
02 Decisions
   ↓
03 Engineering
   ↓
04 API
   ↓
05 Security
   ↓
06 DevOps
   ↓
07 Product
   ↓
08 Design
   ↓
09 Academy
   ↓
10 Developer Relations
   ↓
11 Operations
```

Not every future directory needs to exist immediately.

Directories should acquire content when the corresponding capability becomes active.

---

# 9. Documentation Principles

Frixel company documentation follows five principles.

## Explicit

Important concepts should be stated directly.

## Consistent

Different documents should not define the same concept differently.

## Practical

Documentation should help people make decisions.

## Maintainable

Documents should remain concise enough to update.

## Versioned

Meaningful changes should be reviewed and tracked.

---

# 10. Current vs Future Language

Company documentation should explicitly distinguish current capabilities from future ambitions.

Prefer:

> "Frixel may develop infrastructure products in the future."

Avoid:

> "Frixel provides infrastructure products."

when such products do not currently exist.

Similarly:

> "The Academy is a current strategic initiative."

is appropriate.

This distinction protects the integrity of the company's public and internal positioning.

---

# 11. Document Ownership

Company-level documents are owned by leadership.

Individual contributors may propose changes.

Significant changes should be reviewed before becoming authoritative.

Technical documents may reference company documents but should not redefine company strategy.

---

# 12. Change Management

A change to company documentation should answer:

```text
What changed?
Why did it change?
What does it affect?
Which documents need updating?
Does the roadmap change?
Does architecture change?
```

Major strategic changes should result in updates across affected documentation rather than isolated edits.

---

# 13. Completion Criteria

The `00-company/` documentation layer is considered complete when:

- company identity is clearly defined
- mission, vision, and purpose are documented
- values are documented
- engineering philosophy is documented
- product strategy is documented
- roadmap is documented
- current and future capabilities are clearly separated
- document ownership is clear
- relationships between documents are understood

Completion of this directory does **not** mean the company itself is fully defined forever.

These documents establish the initial operating foundation.

---

# 14. Current Status

```text
00-company/
│
├── README.md
│
├── blueprint.md
│   └── Complete
│
├── mission-vision-purpose.md
│   └── Complete
│
├── core-values.md
│   └── Complete
│
├── engineering-philosophy.md
│   └── Complete
│
├── product-strategy.md
│   └── Complete
│
└── roadmap.md
    └── Complete
```

The company foundation is now established.

---

# 15. Next Documentation Layer

The next layer is:

```text
01-architecture/
```

This is where the company philosophy becomes a technical architecture.

The architecture layer should define:

- system boundaries
- repository architecture
- monorepo strategy
- application architecture
- frontend architecture
- backend architecture
- data architecture
- infrastructure architecture
- communication patterns
- dependency boundaries
- deployment architecture
- security architecture

The architecture documents must follow the principles established in `00-company/`.

---

# 16. Final Principle

The purpose of `00-company/` is not to create documentation for documentation's sake.

It exists so that every future engineer can understand:

> **What Frixel is.**

> **Why it exists.**

> **How it thinks.**

> **What it is building toward.**
