-- Runs once, when the Postgres data volume is first created.
-- A separate database keeps the e2e suite (which TRUNCATEs tables between
-- tests) away from development data.
CREATE DATABASE frixel_academy_test OWNER frixel;
