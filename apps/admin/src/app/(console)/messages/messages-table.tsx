"use client";

import { DataTable, StatusPill, type DataTableColumn, type PillVariant } from "@/components/ui";
import { eatDateTime } from "@/lib/format";
import type { OutboundMessage } from "@/lib/types";

const VARIANT: Record<OutboundMessage["status"], PillVariant> = { pending: "warn", sending: "info", sent: "ok", dead: "bad" };
const STATUS_LABEL: Record<OutboundMessage["status"], string> = { pending: "Pending", sending: "Sending", sent: "Sent", dead: "Failed" };
const KIND_LABEL: Record<string, string> = {
  request_received: "Request received",
  request_approved: "Request approved",
  request_rejected: "Request declined",
  invite_issued: "Invite",
  staff_new_request: "New request alert",
  staff_new_feedback: "New feedback alert",
  lead_received: "Enquiry received",
  staff_new_lead: "New lead alert",
  test: "Test",
};

export function MessagesTable({ items, filtered }: { items: OutboundMessage[]; filtered: boolean }) {
  const columns: DataTableColumn<OutboundMessage>[] = [
    { key: "created_at", header: "Created (EAT)", render: (m) => <span className="font-mono text-xs">{eatDateTime(m.created_at)}</span> },
    { key: "kind", header: "Message", render: (m) => KIND_LABEL[m.kind] ?? m.kind },
    { key: "channel", header: "Channel", render: (m) => (m.channel === "email" ? "Email" : "Telegram") },
    { key: "recipient", header: "Recipient", render: (m) => <span className="break-all font-mono text-xs">{m.recipient}</span> },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <div>
          <StatusPill variant={VARIANT[m.status]} label={STATUS_LABEL[m.status]} />
          {m.last_error ? <div className="mt-1 font-mono text-xs text-text-secondary">{m.last_error}</div> : null}
        </div>
      ),
    },
    { key: "attempts", header: "Attempts", num: true, render: (m) => m.attempts },
    { key: "sent_at", header: "Sent (EAT)", render: (m) => (m.sent_at ? <span className="font-mono text-xs">{eatDateTime(m.sent_at)}</span> : <span className="text-text-meta">not yet</span>) },
  ];
  return (
    <DataTable
      caption="Messages"
      columns={columns}
      data={items}
      keyExtractor={(m) => m.id}
      emptyTitle={filtered ? "Nothing here" : "No messages yet"}
      emptyDescription="Messages appear here when someone requests access, an invite is issued or an enquiry arrives."
    />
  );
}
