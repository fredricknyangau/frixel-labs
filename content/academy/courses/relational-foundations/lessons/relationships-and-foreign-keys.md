---
slug: relationships-and-foreign-keys
title: Relationships and foreign keys
estimated_minutes: 30
outcomes:
  - Distinguish one-to-many from many-to-many relationships
  - Explain what a foreign key enforces
  - Model a many-to-many relationship with a junction table
prerequisites_text:
  - Tables, rows and keys
requires: [tables-rows-and-keys]
review_status: draft
summary: |
  - A **foreign key** is a column whose values must match an existing key in another table. It stops "orphan" references.
  - **One-to-many:** put the foreign key on the "many" side. **Many-to-many:** add a **junction table** with two foreign keys.
  - By default, PostgreSQL **rejects** deleting a row that other rows still reference.
  - A junction table's primary key is often the pair of foreign keys, which also prevents duplicate links.
next_step: |
  Next: **Constraints as enforced rules**, the full toolbox for making the database reject bad data.
competencies:
  - { slug: model-relationships, outcomes: [0, 1, 2] }
  - { slug: enforce-rules-in-database, outcomes: [1] }
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: One course has many lessons, and each lesson belongs to exactly one course. Where does the foreign key go?
      options:
        - { text: "In the courses table, pointing at a lesson", why: "A course has many lessons, but one column in courses could point at only one of them." }
        - { text: "In the lessons table, pointing at the course", correct: true }
        - { text: "In a third table that is always required", why: "A third table is needed for many-to-many, not for one-to-many." }
      hint: "Which table has one row per lesson? Each of those rows needs to say which course it belongs to."
      explanation: In a one-to-many relationship the foreign key lives on the "many" side. Each lesson row stores the id of its one course.
      section: one-to-many-and-many-to-many
      outcomes: [0]
    - type: single_choice
      prompt: Learners can enrol in many courses, and each course has many learners. How do you model this?
      options:
        - { text: "Put a course_id column in learners", why: "That lets each learner be in only one course." }
        - { text: "Put a learner_id column in courses", why: "That lets each course have only one learner." }
        - { text: "Create a junction table with a foreign key to each", correct: true }
        - { text: "Store the course ids as comma-separated text in learners", why: "The database cannot check or index values hidden inside text, so integrity is lost." }
      hint: "Can a single column on either table hold many partner ids at the same time?"
      explanation: A many-to-many relationship needs a junction table (here, enrolments). One foreign key column on either side could only express one-to-many, and comma-separated text defeats the database's ability to check anything.
      section: one-to-many-and-many-to-many
      outcomes: [0, 2]
    - type: single_choice
      prompt: "`enrolments.learner_id` is a foreign key to `learners(id)`. What does PostgreSQL do with `INSERT INTO enrolments VALUES (99, 10)` if no learner has id 99?"
      options:
        - { text: "It inserts the row and creates learner 99", why: "PostgreSQL never invents the referenced row." }
        - { text: "It inserts the row and stores NULL", why: "PostgreSQL never silently changes your value to NULL." }
        - { text: "It rejects the insert with a foreign key violation", correct: true }
      hint: "A foreign key promises that every non-NULL value matches an existing key. What happens to a value that matches nothing?"
      explanation: A foreign key guarantees that every non-NULL value matches an existing key. The insert fails with `violates foreign key constraint`.
      section: foreign-keys
      outcomes: [1]
    - type: true_false
      prompt: By default, PostgreSQL lets you delete a course even if enrolments still reference it, leaving orphan rows behind.
      answer: false
      feedback_true: "That happens when a foreign key is defined with another ON DELETE rule, or not at all. The default (NO ACTION) refuses the delete."
      hint: "Try the delete in the worked example. What happens to the referencing rows?"
      explanation: The default behaviour (NO ACTION) rejects the delete while rows still reference it. You must remove or change the referencing rows first, or define the foreign key with another ON DELETE rule on purpose.
      section: worked-example-learners-courses-and-enrolments
      outcomes: [1]
    - type: multiple_select
      prompt: A junction table `enrolments` has `PRIMARY KEY (learner_id, course_id)`. Which statements are true? Select all that apply.
      options:
        - { text: "The same learner can be enrolled in several different courses", correct: true }
        - { text: "The same learner cannot be enrolled in the same course twice", correct: true }
        - { text: "A learner can be enrolled in only one course", why: "Pairs with a different course_id are different pairs, so one learner can appear many times." }
        - { text: "Each course can have only one learner", why: "Pairs with a different learner_id are different pairs, so one course can appear many times." }
      hint: "The key is the PAIR of columns. What does the pair forbid, and what does it still allow?"
      explanation: The primary key is the PAIR of columns. The pair must be unique, so a learner can appear many times (with different courses) but never twice with the same course.
      section: worked-example-learners-courses-and-enrolments
      outcomes: [2]
    - type: debug_scenario
      prompt: |-
        With the `learners`, `courses` and `enrolments` tables from the worked example (learners 1 and 2, course 10), this statement fails:

        ```sql
        INSERT INTO enrolments VALUES (3, 10);
        ```

        ```text
        ERROR:  insert or update on table "enrolments" violates foreign key constraint "enrolments_learner_id_fkey"
        DETAIL:  Key (learner_id)=(3) is not present in table "learners".
        ```

        What is the cause?
      options:
        - { text: "There is no learner with id 3, so the foreign key rejects the row", correct: true }
        - { text: "Course 10 does not exist", why: "The DETAIL line names `learner_id`, the learner column. Course 10 exists." }
        - { text: "A junction table cannot have two foreign keys", why: "Two foreign keys is exactly what a junction table has." }
        - { text: "The primary key (learner_id, course_id) is missing", why: "The primary key exists. The error names a foreign key constraint, not a key violation." }
      hint: "Read the DETAIL line: which column, and which table is it not present in?"
      explanation: The foreign key `enrolments_learner_id_fkey` requires every `learner_id` to exist in `learners`. Learner 3 does not, so PostgreSQL refuses the row. Insert the learner first, or fix the id.
      section: foreign-keys
      outcomes: [1]
    - type: explain_why
      prompt: Why does a many-to-many relationship need a junction table instead of a list of ids in a column?
      hint: "Think about what you could and could not check, index or join if the ids were stored as one piece of text."
      explanation: A list in one column cannot be checked by a foreign key, indexed per value, or joined properly. A junction table stores one row per pair, so each side gets a real foreign key, and its composite primary key stops the same pair being stored twice.
      section: one-to-many-and-many-to-many
      outcomes: [2]
---
## Relationships between tables

::: retrieval Think first
Why is copying a course title into every enrolment row a risky way to connect learners and courses?

---

If the title changes you must find and change every copy, and any copy you miss disagrees with the rest. Storing the course once and referring to it keeps one fact in one place.
:::

Real data is connected. A learner enrols in courses. A course has lessons. Instead of copying a course's title into every enrolment row, we store the course **once** and have other rows *refer* to it by key. That keeps one fact in one place.

## Foreign keys

::: retrieval Think first
A course row exists once, and an enrolment refers to it. What should the database do if someone enrols a learner in a course id that does not exist?

---

It should refuse. A foreign key makes PostgreSQL check that the referenced row exists. That check is called referential integrity.
:::

::: definition Foreign key
A column (or columns) in one table whose values must match a key value in another table (or be NULL). PostgreSQL checks this on every insert, update and delete, which is called **referential integrity**.
:::

In SQL you write `REFERENCES other_table (key_column)`. The referenced columns must be a primary key or have a UNIQUE constraint.

::: margin Direction
The table that has the `REFERENCES` clause is the one that points. The table it points at is not changed.
:::

Two details people often miss:

- A foreign key column can contain `NULL` (meaning "no related row") unless you also declare it `NOT NULL`.
- PostgreSQL does **not** automatically create an index on the referencing column. Add one yourself if you will often look rows up by it. (We meet indexes in a later course.)

## One-to-many and many-to-many

::: retrieval Think first
A learner enrols in many courses, and a course has many learners. Why can you not store this in one column of either table?

---

One column can hold one value. A relationship with many on both sides needs one row per pair, which is what a junction table provides.
:::

**One-to-many:** one course has many lessons; each lesson has one course. Put the foreign key on the *many* side: `lessons.course_id` references `courses(id)`.

**Many-to-many:** a learner enrols in many courses and a course has many learners. A single column on either table cannot express that. Add a **junction table** (also called a join or association table) with one foreign key to each side. Its primary key is usually the *pair* of columns, which also prevents enrolling twice in the same course.

::: warning Do not store lists in a column
Writing `course_ids = '10,20'` into the learners table cannot be checked, indexed or joined properly. Model the relationship with a junction table.
:::

## Worked example: learners, courses and enrolments

*Run on PostgreSQL 16.15.*

```sql
CREATE TABLE learners (id integer PRIMARY KEY, display_name text NOT NULL);
CREATE TABLE courses  (id integer PRIMARY KEY, title text NOT NULL);
CREATE TABLE enrolments (
  learner_id integer NOT NULL REFERENCES learners (id),
  course_id  integer NOT NULL REFERENCES courses (id),
  PRIMARY KEY (learner_id, course_id)
);

INSERT INTO learners VALUES (1, 'Ada'), (2, 'Grace');
INSERT INTO courses  VALUES (10, 'PostgreSQL Foundations'), (20, 'HTTP Basics');
INSERT INTO enrolments VALUES (1, 10), (1, 20), (2, 10);
```

Read the relationship back with joins (each `JOIN ... ON` follows a foreign key):

```sql
SELECT l.display_name, c.title
FROM enrolments e
JOIN learners l ON l.id = e.learner_id
JOIN courses  c ON c.id = e.course_id
ORDER BY l.display_name, c.title;
```

```text
 display_name |         title
--------------+------------------------
 Ada          | HTTP Basics
 Ada          | PostgreSQL Foundations
 Grace        | PostgreSQL Foundations
(3 rows)
```

Now violate the relationships. Enrol a learner who does not exist:

```sql
INSERT INTO enrolments VALUES (99, 10);
```

```text
ERROR:  insert or update on table "enrolments" violates foreign key constraint "enrolments_learner_id_fkey"
DETAIL:  Key (learner_id)=(99) is not present in table "learners".
```

Delete a course that still has enrolments:

```sql
DELETE FROM courses WHERE id = 10;
```

```text
ERROR:  update or delete on table "courses" violates foreign key constraint "enrolments_course_id_fkey" on table "enrolments"
DETAIL:  Key (id)=(10) is still referenced from table "enrolments".
```

Enrol the same learner in the same course twice:

```sql
INSERT INTO enrolments VALUES (1, 10);
```

```text
ERROR:  duplicate key value violates unique constraint "enrolments_pkey"
DETAIL:  Key (learner_id, course_id)=(1, 10) already exists.
```

::: tip Reading the error
`DETAIL` tells you the exact key involved. The constraint name (`enrolments_course_id_fkey`) tells you which rule fired. Learn to read both before you change anything.
:::

::: margin Reading REFERENCES
Read `REFERENCES courses (id)` as: this value must exist over there.
:::

## Try it

::: checkpoint Try it
Add a `lessons` table with `id`, `title` and a `course_id` that references `courses(id)`. (1) Insert a lesson for course 20. (2) Try to insert a lesson for course 999 and read the error. (3) Is `course_id` allowed to be NULL as written? Add `NOT NULL` and explain what business rule that adds.
:::

::: project milestone=design
In your capstone data model, draw each relationship, decide which side holds the foreign key, and add a junction table for every many-to-many relationship.
:::
