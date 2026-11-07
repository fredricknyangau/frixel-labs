-- Foundation migration (hand-written; Prisma has no models yet).
--
-- WHY hand-written: `citext` is a Postgres extension and the per-domain
-- schemas must exist before any model migration places tables in them. Prisma
-- can create schemas for models, but it never creates extensions.

-- citext: case-insensitive text, used for e-mail addresses so that
-- "Fred@x.com" and "fred@x.com" are the same account at the DATABASE level
-- (a unique index on a plain text column would allow both).
CREATE EXTENSION IF NOT EXISTS citext;

-- One Postgres schema per domain (ADR-0012). Identity owns accounts; Academy
-- owns learning data. Academy never has a foreign key into identity tables.
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS academy;

-- A reusable trigger function that makes rows append-only / immutable.
-- Used by later migrations on tables whose rows must never change once
-- written (content versions, assessment attempts, progress events).
-- A trigger is the only place this rule is enforced no matter WHICH code
-- path (API, CLI, a psql session) tries to UPDATE or DELETE a row.
CREATE OR REPLACE FUNCTION academy.forbid_modification() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% on %.% is not allowed: rows are immutable',
    TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;
