---
slug: tables-rows-and-keys
title: Tables, rows and keys
estimated_minutes: 25
outcomes:
  - Describe a table as rows and typed columns
  - Explain what a primary key guarantees
  - Distinguish a primary key from a UNIQUE constraint
prerequisites_text:
  - Comfort using a terminal
  - PostgreSQL 16 and psql available locally
requires: []
review_status: draft
setup_guide: postgresql-nodejs-ubuntu-24-04
summary: |
  - A **table** holds **rows**; each row has the same typed **columns**.
  - A **primary key** identifies exactly one row: it is **unique** and **never NULL**. Every table should have one.
  - A **UNIQUE** constraint also forbids duplicates, but a table can have several, and a UNIQUE column may still contain NULLs.
  - Constraints are checked by PostgreSQL itself, so the rule holds no matter which program writes the data.
next_step: |
  Next: **Relationships and foreign keys**, where one table points at another and PostgreSQL checks the pointer.
competencies:
  - { slug: design-table-keys, outcomes: [0, 1, 2] }
  - { slug: enforce-rules-in-database, outcomes: [2] }
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: In a relational table, what does one **row** represent?
      options:
        - { text: "One column definition, such as its name and type", why: "A column describes what every row has. It is not one row." }
        - { text: "One record: a single thing described by a value in each column", correct: true }
        - { text: "One index that speeds up lookups", why: "An index is a separate structure that speeds up lookups. It is not a stored record." }
        - { text: "One database connection", why: "A connection is how a program talks to PostgreSQL. It holds no table data." }
      hint: "Think about what you add to a table each time you store one more learner."
      explanation: A row is one record. The columns describe what every row has; each row supplies a value for each column.
      section: the-idea-data-as-tables
      outcomes: [0]
    - type: true_false
      prompt: A table with no primary key or UNIQUE constraint cannot store two identical rows.
      answer: false
      feedback_true: "Duplicates are rejected only by a constraint. Without one, nothing compares a new row with the existing rows."
      hint: "Is anything in the table definition stopping a second, identical INSERT?"
      explanation: Without a constraint nothing stops duplicates. PostgreSQL happily stores two identical rows, which is one reason every table should have a primary key.
      section: primary-keys
      outcomes: [0, 1]
    - type: multiple_select
      prompt: Which guarantees does a **primary key** give you? Select all that apply.
      options:
        - { text: "No two rows share the same key value", correct: true }
        - { text: "The key value is never NULL", correct: true }
        - { text: "The key value is always a number", why: "A primary key can be text, for example a country code." }
        - { text: "The rows are stored in key order", why: "A key says which row, not where it is stored or in what order it is returned. Use ORDER BY for order." }
      hint: "Test each statement against a primary key made of text. Does it still make sense?"
      explanation: A primary key is unique and NOT NULL. It can be text or a number, and a primary key does not promise any storage or result order (use ORDER BY for order).
      section: primary-keys
      outcomes: [1]
    - type: single_choice
      prompt: A table has `PRIMARY KEY (id)` and `email text UNIQUE`. How many UNIQUE constraints can a single table have?
      options:
        - { text: "Only one, like the primary key", why: "Only the primary key is limited to one per table. UNIQUE constraints are not." }
        - { text: "As many as the table needs", correct: true }
        - { text: "Exactly two", why: "There is no fixed number: each rule gets its own constraint." }
        - { text: "None, UNIQUE is only allowed on primary keys", why: "UNIQUE can be added to any column. It is not reserved for primary keys." }
      hint: "Count the constraints in the example: `PRIMARY KEY (id)` and `email text UNIQUE`. Is there a limit?"
      explanation: A table has at most one primary key but can have many UNIQUE constraints, for example one on email and another on a username.
      section: natural-and-surrogate-keys
      outcomes: [2]
    - type: single_choice
      prompt: In PostgreSQL, a column has a UNIQUE constraint but no NOT NULL. How many rows with a NULL in that column can you insert?
      options:
        - { text: "Only one", why: "That would treat two unknowns as equal, which UNIQUE does not do by default." }
        - { text: "None, NULL is always rejected", why: "NULL is rejected only when NOT NULL is declared, or in a primary key." }
        - { text: "Any number, because NULLs are not considered equal to each other", correct: true }
      hint: "In SQL, is one unknown value equal to another unknown value?"
      explanation: By default UNIQUE does not treat NULLs as duplicates, so many NULLs are allowed. A primary key adds NOT NULL, which is the practical difference.
      section: natural-and-surrogate-keys
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        A teammate runs this and PostgreSQL accepts both rows without an error:

        ```sql
        CREATE TABLE learners (id integer, email text);
        INSERT INTO learners VALUES (1, 'ada@example.com'), (1, 'grace@example.com');
        ```

        Two different learners now share `id` 1. What is the cause?
      options:
        - { text: "`id` has no PRIMARY KEY or UNIQUE constraint, so nothing checks for duplicates", correct: true }
        - { text: "An `integer` column can never be unique", why: "Integer columns can be primary keys and UNIQUE. The table simply never declared a constraint." }
        - { text: "The INSERT needed a COMMIT before duplicates are detected", why: "Duplicate checks happen during the INSERT itself, if a constraint exists. A COMMIT only makes the rows visible to others." }
        - { text: "`email` must be declared before `id` for keys to work", why: "Column order has no effect on constraints." }
      hint: "Read the CREATE TABLE line again. Which word that makes a rule is missing?"
      explanation: A constraint is what makes PostgreSQL compare a new row with existing rows. With no PRIMARY KEY or UNIQUE on `id`, nothing does, so both rows are stored. The fix is `id integer PRIMARY KEY`.
      section: primary-keys
      outcomes: [1]
    - type: explain_why
      prompt: In your own words, why can a UNIQUE column hold many NULLs, and what would you add if the column must always have a value?
      hint: "What does NULL mean, and can PostgreSQL say that two unknown values are the same?"
      explanation: NULL means "unknown". Two unknowns are not known to be equal, so UNIQUE does not see them as duplicates and many NULLs are allowed. If a value is required, add NOT NULL (a primary key implies it).
      section: natural-and-surrogate-keys
      outcomes: [2]
---
## The idea: data as tables

::: retrieval Think first
You keep a list of learners in a spreadsheet. What does each row stand for, and what does each column stand for?

---

Each row is one learner (one record). Each column is one fact you record about every learner, such as an email. A database table is the same idea with stricter rules.
:::

A relational database stores data in **tables**. A table has named, typed **columns** (for example `id integer`, `email text`) and holds **rows**. Each row is one record: one learner, one course, one payment. Every row has a value for every column, even if that value is `NULL` (meaning "unknown or not applicable").

::: definition Table, row, column
A **table** is a collection of rows. A **row** is one record. A **column** is one named, typed attribute that every row has.
:::

Notice what is *not* promised: rows have no built-in order. If you need an order you ask for it with `ORDER BY`.

::: margin Spreadsheet habit
A spreadsheet row stays where you put it. A table row has no position at all.
:::

## Primary keys

::: retrieval Think first
A table holds learners. How would you point at exactly one of them? What would have to be true about the value you use?

---

The value must be different for every row, and it must always be present. That is the idea behind a primary key, defined next.
:::

How do you point at exactly one row? You need a value that no other row shares. That is a **primary key**.

::: definition Primary key
A column (or set of columns) whose value identifies exactly one row. PostgreSQL enforces two guarantees: values are **unique**, and values are **never NULL**.
:::

A table has **at most one** primary key. Without any key or UNIQUE constraint, PostgreSQL will store two completely identical rows without complaint, and then "update the learner with id 1" becomes ambiguous.

::: warning Do not rely on row order or "the first row"
A primary key tells you *which* row. It does not tell you where the row is stored or in what order a query returns it.
:::

## Natural and surrogate keys

::: retrieval Think first
A learner changes their email address. If email is the primary key, what else has to change?

---

Every row in other tables that refers to that email has to change as well. This is why many designs use a meaningless surrogate key and keep the email as a separate UNIQUE column.
:::

A **natural key** comes from the real world (an email address, a country code). A **surrogate key** is a meaningless identifier the database or application generates (an integer or a UUID). Both can work. Natural keys can change (people change email addresses), which is why many designs use a surrogate primary key and add a **UNIQUE** constraint on the natural value.

A **UNIQUE** constraint also forbids duplicates, but it differs from a primary key in two ways:

- a table can have **many** UNIQUE constraints, but only **one** primary key;
- a UNIQUE column can still contain `NULL`, and by default PostgreSQL allows **any number** of NULLs in it, because two unknowns are not considered equal.

::: margin Aside
Email addresses change. If the key changes, every row that refers to it has to change too.
:::

## Worked example: a learners table

*Every output on this page was produced by running the statements on PostgreSQL 16.15 (the `postgres:16` Docker image).*

::: example Create a table with a primary key and a UNIQUE email
We store learners with a surrogate `id` as the primary key, and keep `email` unique.
:::

```sql
CREATE TABLE learners (
  id           integer PRIMARY KEY,
  email        text NOT NULL UNIQUE,
  display_name text NOT NULL
);

INSERT INTO learners (id, email, display_name) VALUES
  (1, 'ada@example.com',   'Ada'),
  (2, 'grace@example.com', 'Grace');

SELECT * FROM learners;
```

```text
 id |       email       | display_name
----+-------------------+--------------
  1 | ada@example.com   | Ada
  2 | grace@example.com | Grace
(2 rows)
```

Because `id` is the key, you can fetch exactly one row:

```sql
SELECT display_name FROM learners WHERE id = 2;
```

```text
 display_name
--------------
 Grace
(1 row)
```

Now try to break the rules. First, reuse an `id`:

```sql
INSERT INTO learners (id, email, display_name) VALUES (1, 'alan@example.com', 'Alan');
```

```text
ERROR:  duplicate key value violates unique constraint "learners_pkey"
DETAIL:  Key (id)=(1) already exists.
```

Then reuse an email under a new `id`:

```sql
INSERT INTO learners (id, email, display_name) VALUES (3, 'ada@example.com', 'Ada again');
```

```text
ERROR:  duplicate key value violates unique constraint "learners_email_key"
DETAIL:  Key (email)=(ada@example.com) already exists.
```

PostgreSQL named the constraints for you: `learners_pkey` and `learners_email_key`. Inspect them with `\d learners` in `psql`:

```text
                 Table "public.learners"
    Column    |  Type   | Collation | Nullable | Default
--------------+---------+-----------+----------+---------
 id           | integer |           | not null |
 email        | text    |           | not null |
 display_name | text    |           | not null |
Indexes:
    "learners_pkey" PRIMARY KEY, btree (id)
    "learners_email_key" UNIQUE CONSTRAINT, btree (email)
```

::: tip Notice
Both rules were enforced by the **database**, not by your application code. A bug, a second program, or a manual `psql` session cannot get around them.
:::

## Try it

::: checkpoint Try it
In a scratch database, create a `courses` table with an integer primary key and a `title`. Insert two courses. Then (1) insert a third with a repeated `id`, (2) add a `UNIQUE` constraint on `title` and try to insert a course with a repeated title. For each failure, write down the constraint name PostgreSQL reports and say which rule it enforces.
:::

::: project milestone=design
When you design your capstone's data model, give every table a primary key and decide which real-world values also need a UNIQUE constraint.
:::
