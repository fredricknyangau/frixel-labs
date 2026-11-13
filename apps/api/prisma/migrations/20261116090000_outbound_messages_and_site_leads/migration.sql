-- ADR-0023: transactional outbox (platform.outbound_messages) and company-site leads (site.leads).
-- ADDITIVE ONLY: one new schema, two new tables, their constraints and indexes. No existing table, column,
-- constraint or index is touched. Forward-only. The CHECKs, the partial index and the expression index below
-- are hand-written because Prisma cannot express them.
--
-- Prisma generated the CREATE statements; the sections "hand-written" add what it cannot.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "site";

-- CreateTable
CREATE TABLE "platform"."outbound_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "channel" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "payload" BYTEA,
    "recipient_hint" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_error" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbound_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site"."leads" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "organisation" TEXT,
    "building" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "need" TEXT NOT NULL,
    "context" TEXT,
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_hash" TEXT NOT NULL,
    "window_bucket" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "staff_note" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "outbound_messages_dedupe_key_key" ON "platform"."outbound_messages"("dedupe_key");

-- CreateIndex
CREATE INDEX "outbound_messages_created_at_id_idx" ON "platform"."outbound_messages"("created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "leads_status_created_at_idx" ON "site"."leads"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "leads_ip_hash_created_at_idx" ON "site"."leads"("ip_hash", "created_at");

-- ---------------------------------------------------------------------------------------------------------
-- hand-written: platform.outbound_messages constraints and the poller index
-- ---------------------------------------------------------------------------------------------------------
ALTER TABLE "platform"."outbound_messages"
  ADD CONSTRAINT "outbound_messages_channel_check" CHECK (channel IN ('email', 'telegram')),
  ADD CONSTRAINT "outbound_messages_kind_check" CHECK (kind IN (
    'request_received', 'request_approved', 'request_rejected', 'invite_issued',
    'staff_new_request', 'staff_new_feedback', 'lead_received', 'staff_new_lead', 'test')),
  ADD CONSTRAINT "outbound_messages_status_check" CHECK (status IN ('pending', 'sending', 'sent', 'dead')),
  ADD CONSTRAINT "outbound_messages_attempts_check" CHECK (attempts BETWEEN 0 AND 10),
  ADD CONSTRAINT "outbound_messages_last_error_len" CHECK (last_error IS NULL OR char_length(last_error) <= 300);

-- The poller only ever looks for due pending rows (and, by a second query, expired 'sending' leases).
CREATE INDEX "outbound_messages_due_idx" ON "platform"."outbound_messages" ("next_attempt_at") WHERE status = 'pending';

-- ---------------------------------------------------------------------------------------------------------
-- hand-written: site.leads constraints and the duplicate key
-- ---------------------------------------------------------------------------------------------------------
ALTER TABLE "site"."leads"
  ADD CONSTRAINT "leads_name_len" CHECK (char_length(name) BETWEEN 1 AND 120),
  ADD CONSTRAINT "leads_email_len" CHECK (char_length(email::text) <= 254),
  ADD CONSTRAINT "leads_organisation_len" CHECK (organisation IS NULL OR char_length(organisation) <= 120),
  ADD CONSTRAINT "leads_building_len" CHECK (char_length(building) BETWEEN 10 AND 2000),
  ADD CONSTRAINT "leads_need_len" CHECK (char_length(need) BETWEEN 10 AND 2000),
  ADD CONSTRAINT "leads_stage_check" CHECK (stage IN ('exploring', 'planning', 'building', 'production', 'not_sure')),
  ADD CONSTRAINT "leads_context_len" CHECK (context IS NULL OR char_length(context) <= 60),
  ADD CONSTRAINT "leads_status_check" CHECK (status IN ('new', 'contacted', 'closed')),
  ADD CONSTRAINT "leads_staff_note_len" CHECK (char_length(staff_note) <= 1000);

-- An identical resubmission (same email, same 30-day bucket, same message) is a duplicate.
-- md5 keeps the index entry small however long the message is.
CREATE UNIQUE INDEX "leads_email_bucket_message_key" ON "site"."leads" ("email", "window_bucket", md5(building || need));
