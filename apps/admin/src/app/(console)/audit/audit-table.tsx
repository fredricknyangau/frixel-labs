"use client";

import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { auditSentence } from "@/lib/audit-sentence";
import { eatDateTime } from "@/lib/format";
import type { AuditViewItem } from "@/lib/types";

export function AuditTable({ items, hasFilters }: { items: AuditViewItem[]; hasFilters: boolean }) {
  const columns: DataTableColumn<AuditViewItem>[] = [
    { key: "createdAt", header: "When (EAT)", render: (e) => <span className="whitespace-nowrap font-mono text-xs">{eatDateTime(e.createdAt)}</span> },
    { key: "area", header: "Area", render: (e) => <StatusPill variant="mute" label={e.area} showDot={false} /> },
    {
      key: "what",
      header: "What happened",
      render: (e) => (
        <div>
          <div>{auditSentence(e)}</div>
          {e.reason ? <div className="mt-0.5 text-xs text-text-secondary">Reason: {e.reason}</div> : null}
        </div>
      ),
    },
    { key: "action", header: "Action", render: (e) => <span className="font-mono text-xs text-text-meta">{e.action}</span> },
  ];
  return (
    <DataTable
      caption="Audit events"
      columns={columns}
      data={items}
      keyExtractor={(e) => e.id}
      emptyTitle="No audit events yet"
      emptyDescription="Every admin action is recorded here."
      emptyPill={{ label: "Empty", variant: "mute" }}
      hasActiveFilters={hasFilters}
    />
  );
}
