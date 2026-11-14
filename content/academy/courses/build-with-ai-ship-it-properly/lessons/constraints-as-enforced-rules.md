---
slug: constraints-as-enforced-rules
title: Constraints as enforced rules
estimated_minutes: 30
outcomes:
  - Choose the right constraint for a business rule
  - Read a constraint violation error
  - Explain why database constraints complement application validation
prerequisites_text:
  - Tables, rows and keys
  - Relationships and foreign keys
requires: [relationships-and-foreign-keys]
review_status: draft
summary: |
  - **Constraints** are rules PostgreSQL checks on every write: `NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK`, plus `DEFAULT` values.
  - A `CHECK` accepts a row when its condition is **true or unknown (NULL)**, so pair it with `NOT NULL` when a value is required.
  - A **partial unique index** applies a uniqueness rule to only some rows.
  - Application validation gives friendly messages; database constraints give the guarantee. Use both.
next_step: |
  Next: **Money, time and phone numbers** (draft). Choosing column types an AI tool often gets wrong.
competencies:
  - { slug: enforce-rules-in-database, outcomes: [0] }
  - { slug: read-constraint-errors, outcomes: [1] }
  - { slug: place-validation, outcomes: [2] }
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: Which constraint is the best fit for the rule "estimated minutes must be greater than zero"?
      options:
        - { text: "NOT NULL", why: "NOT NULL forbids only NULL. 0 and -5 would still be accepted." }
        - { text: "UNIQUE", why: "UNIQUE forbids duplicates, not small values." }
        - { text: "CHECK (estimated_minutes > 0)", correct: true }
        - { text: "FOREIGN KEY", why: "A foreign key checks that a value exists in another table." }
      hint: "Which constraint can evaluate an arbitrary condition such as `> 0`?"
      explanation: A CHECK constraint evaluates an arbitrary condition on the row. NOT NULL only forbids NULL, UNIQUE forbids duplicates, and a foreign key points at another table.
      section: the-constraint-toolbox
      outcomes: [0]
    - type: single_choice
      prompt: "A column is declared `estimated_minutes integer CHECK (estimated_minutes > 0)` with no NOT NULL. You insert a row with `estimated_minutes = NULL`. What happens?"
      options:
        - { text: "The insert is rejected, because NULL is not greater than zero", why: "`NULL > 0` is not false, it is unknown, and a CHECK lets unknown through." }
        - { text: "The insert succeeds, because a CHECK passes when its condition is unknown (NULL)", correct: true }
        - { text: "PostgreSQL replaces NULL with 0", why: "A DEFAULT is used only when you omit the column. An explicit NULL is never rewritten." }
      hint: "A CHECK rejects a row only when its condition is false. What is the value of `NULL > 0`?"
      explanation: A CHECK only rejects a row when the condition is false. With a NULL input the condition is unknown, so the row is accepted. Add NOT NULL when the value is required.
      section: the-constraint-toolbox
      outcomes: [0, 1]
    - type: single_choice
      prompt: "You see: `ERROR: new row for relation \"lessons\" violates check constraint \"lessons_status_check\"` with `DETAIL: Failing row contains (3, Typo, 10, publishd).` What does it tell you?"
      options:
        - { text: "The status value is not one of the values the CHECK allows", correct: true }
        - { text: "The id 3 already exists", why: "A duplicate id would name a primary key or unique constraint, not a check constraint." }
        - { text: "The table does not exist", why: "A missing table gives `relation ... does not exist`. This message names a constraint." }
        - { text: "A foreign key is missing", why: "The message says check constraint, not foreign key constraint." }
      hint: "Read two things in the message: the constraint name and the failing row. What is odd about the last value?"
      explanation: The constraint name points to the status CHECK, and the failing row shows the misspelt value 'publishd'. Reading both the name and the DETAIL tells you what to fix.
      section: worked-example-the-lessons-table
      outcomes: [1]
    - type: true_false
      prompt: If your application validates input before saving, database constraints are redundant.
      answer: false
      feedback_true: "Scripts, other services, manual fixes and racing requests bypass your application code. Only the database sees every write."
      hint: "Can anything write to the database without passing through your validation code?"
      explanation: Application checks give friendly messages, but other programs, bugs, scripts and race conditions can still write bad data. Database constraints are the final guarantee.
      section: why-enforce-rules-in-the-database
      outcomes: [2]
    - type: single_choice
      prompt: You want at most one **published** lesson per title, but any number of drafts with the same title. Which tool fits?
      options:
        - { text: "A plain UNIQUE constraint on title", why: "A plain UNIQUE would also reject duplicate drafts." }
        - { text: "A partial unique index on title WHERE status = 'published'", correct: true }
        - { text: "A CHECK constraint on status", why: "A CHECK limits what values status may take. It cannot compare one row with another." }
      hint: "Which tool can limit uniqueness to only some rows?"
      explanation: A plain UNIQUE on title would also forbid duplicate drafts. A partial unique index applies the rule only to rows matching the WHERE condition.
      section: beyond-column-constraints
      outcomes: [0]
    - type: debug_scenario
      prompt: |-
        The rule is "minutes must be greater than zero", yet a row with no minutes was accepted:

        ```sql
        CREATE TABLE lessons (
          id                integer PRIMARY KEY,
          title             text NOT NULL,
          estimated_minutes integer CHECK (estimated_minutes > 0)
        );
        INSERT INTO lessons VALUES (1, 'Untimed', NULL);
        ```

        The INSERT succeeds. What is the cause?
      options:
        - { text: "A CHECK accepts NULL (unknown), and the column was not declared NOT NULL", correct: true }
        - { text: "CHECK constraints are only enforced on UPDATE", why: "CHECK constraints run on both INSERT and UPDATE." }
        - { text: "`NULL > 0` is true", why: "`NULL > 0` is unknown, not true. A CHECK rejects only a false result, so unknown passes." }
        - { text: "The table needs an index on `estimated_minutes`", why: "Indexes speed up lookups. They do not decide whether a row is accepted." }
      hint: "What does `NULL > 0` evaluate to, and what does CHECK do with that result?"
      explanation: A CHECK rejects a row only when its condition is false. `NULL > 0` is unknown, so the row passes. Add `NOT NULL` to the column when a value is required.
      section: the-constraint-toolbox
      outcomes: [0, 1]
    - type: explain_why
      prompt: Explain why a database constraint complements application validation instead of replacing it.
      hint: "Who gives the friendly message, and who guarantees the rule when the app is not the only writer?"
      explanation: Application validation gives fast, friendly messages. The database constraint gives the guarantee, because every writer (other services, scripts, manual fixes, racing requests) goes through it. Use both, and treat the database as the source of truth.
      section: why-enforce-rules-in-the-database
      outcomes: [2]
---
## Why enforce rules in the database

::: retrieval Think first
Your API already checks that an email looks valid. Name one way bad data could still reach the table.

---

A second service, a script, a manual fix in psql, a bug, or two requests racing each other can all write without going through that check. A constraint is checked on every write.
:::

Your application probably validates input already. Why also teach the database the rules? Because the application is not the only writer, and it is not always right. A second service, a migration script, a manual fix in `psql`, a bug, or two requests racing each other can all put bad data in. A **constraint** is a rule PostgreSQL checks on *every* write, from *every* client, as part of the same operation. It is the last line of defence and the only one that cannot be bypassed by forgetting to call a function.

Application validation is still useful: it produces friendly messages. Use both, and treat the database as the source of truth.

::: margin Both, not either
The app says "that email is taken, try another". The database makes sure it can never be taken twice.
:::

## The constraint toolbox

::: retrieval Think first
Name three rules you would want a lessons table to enforce. Which kind of constraint would express each one?

---

For example: a title must be present (NOT NULL), a status must be one of a few values (CHECK), and published titles must not repeat (a partial unique index). The sections below show each.
:::

| Constraint | Rule it enforces |
|---|---|
| `NOT NULL` | A value must be present |
| `UNIQUE` | No two rows share this value (NULLs aside) |
| `PRIMARY KEY` | `UNIQUE` + `NOT NULL`, identifies the row |
| `FOREIGN KEY` | The value must match a row in another table |
| `CHECK (condition)` | The condition must not be false |
| `DEFAULT value` | Not a check: the value used when none is given |

::: warning CHECK passes on NULL
A `CHECK` rejects a row only when its condition is **false**. If an input is NULL the condition is *unknown*, and unknown is accepted. If a value is required, add `NOT NULL` as well.
:::

## Beyond column constraints

::: retrieval Think first
Only one lesson per course may be marked `published`, but any number can be drafts. Can a plain UNIQUE constraint on the status column express that?

---

No: it would allow only one draft too. A partial unique index applies uniqueness only to rows that match a WHERE condition.
:::

Sometimes a rule applies to only some rows. A **partial unique index** is a unique index with a `WHERE` clause: uniqueness is enforced only among the rows that match. (It is created with `CREATE UNIQUE INDEX`, not as a column constraint.)

## Worked example: the lessons table

*Run on PostgreSQL 16.15.*

```sql
CREATE TABLE lessons (
  id                integer PRIMARY KEY,
  title             text    NOT NULL,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes > 0),
  status            text    NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published'))
);

INSERT INTO lessons (id, title, estimated_minutes) VALUES (1, 'Tables, rows and keys', 20);
SELECT id, title, estimated_minutes, status FROM lessons;
```

The `status` was filled in by `DEFAULT`:

```text
 id |         title         | estimated_minutes | status
----+-----------------------+-------------------+--------
  1 | Tables, rows and keys |                20 | draft
(1 row)
```

Break each rule in turn.

```sql
INSERT INTO lessons (id, title, estimated_minutes) VALUES (2, 'Broken', 0);
```

```text
ERROR:  new row for relation "lessons" violates check constraint "lessons_estimated_minutes_check"
DETAIL:  Failing row contains (2, Broken, 0, draft).
```

```sql
INSERT INTO lessons (id, title, estimated_minutes, status) VALUES (3, 'Typo', 10, 'publishd');
```

```text
ERROR:  new row for relation "lessons" violates check constraint "lessons_status_check"
DETAIL:  Failing row contains (3, Typo, 10, publishd).
```

```sql
INSERT INTO lessons (id, estimated_minutes) VALUES (4, 10);
```

```text
ERROR:  null value in column "title" of relation "lessons" violates not-null constraint
DETAIL:  Failing row contains (4, null, 10, draft).
```

Now the partial unique index: at most one *published* lesson per title.

```sql
CREATE UNIQUE INDEX lessons_one_published_title ON lessons (title) WHERE status = 'published';

INSERT INTO lessons (id, title, estimated_minutes, status) VALUES (5, 'Same title', 5, 'published');
INSERT INTO lessons (id, title, estimated_minutes, status) VALUES (6, 'Same title', 5, 'published');
INSERT INTO lessons (id, title, estimated_minutes, status) VALUES (7, 'Same title', 5, 'draft');
SELECT id, title, status FROM lessons ORDER BY id;
```

The first insert succeeds; the second fails; the third (a draft) succeeds:

```text
ERROR:  duplicate key value violates unique constraint "lessons_one_published_title"
DETAIL:  Key (title)=(Same title) already exists.
```

```text
 id |         title         |  status
----+-----------------------+-----------
  1 | Tables, rows and keys | draft
  5 | Same title            | published
  7 | Same title            | draft
(3 rows)
```

::: tip Why the constraint names matter
`lessons_status_check` and `lessons_estimated_minutes_check` were generated names. In real projects, name constraints deliberately so errors and migrations are readable.
:::

::: margin Name your constraints
The constraint name appears in the error message. Readable names make a failure easier to diagnose.
:::

## Try it

::: checkpoint Try it
Extend `lessons` with a `position integer` that must be at least 1 and must be unique within a course (add a `course_id`). First write the rule in plain English, then pick the constraint(s). Try to violate each one and read the error. Finally, explain to a teammate why your API's validation alone would not be enough.
:::

::: project milestone=verification
Add tests to your capstone that try to insert invalid data and expect the constraint violation.
:::
