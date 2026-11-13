-- ADR-0022 (erasure, amended 2026-11-13): decision records are an ADR-0017 private category, so an admin-run erasure
-- must be able to delete them. They are protected by `decision_records_immutable`, which used the shared
-- academy.forbid_modification() and refused every UPDATE and DELETE.
--
-- This migration replaces ONLY that one trigger's function. The rules after it:
--   * UPDATE is always refused (rows stay immutable while they exist).
--   * DELETE is refused UNLESS the current transaction ran `SET LOCAL frixel.erasure = 'on'`
--     (set_config('frixel.erasure', 'on', true)). Only the erasure service does that, inside its single transaction;
--     the setting disappears when the transaction ends.
--   * academy.forbid_modification() and every other immutable table's trigger are NOT touched.
-- Tradeoff: any code that can run SET LOCAL could now delete decision records; database access control is unchanged.
-- Forward-only. CREATE OR REPLACE TRIGGER swaps the definition atomically (PostgreSQL 14+).

CREATE OR REPLACE FUNCTION academy.decision_records_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('frixel.erasure', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% on %.% is not allowed: rows are immutable',
    TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE OR REPLACE TRIGGER decision_records_immutable BEFORE UPDATE OR DELETE ON academy.decision_records
  FOR EACH ROW EXECUTE FUNCTION academy.decision_records_guard();
