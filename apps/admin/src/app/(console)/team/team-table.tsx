"use client";

import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatDateTime } from "@/lib/format";
import type { StaffMember } from "@/lib/types";
import { StaffActions } from "./staff-actions";

export function TeamTable({ items, selfId, canWrite }: { items: StaffMember[]; selfId: string | null; canWrite: boolean }) {
  const columns: DataTableColumn<StaffMember>[] = [
    {
      key: "person",
      header: "Person",
      render: (m) => (
        <div>
          {m.displayName}
          {m.id === selfId ? <span className="ml-2 font-mono text-xs text-text-secondary">you</span> : null}
          <div className="break-all text-xs text-text-secondary">{m.email ?? m.email_masked}</div>
        </div>
      ),
    },
    { key: "roles", header: "Roles", render: (m) => <span className="font-mono text-xs">{m.roles.join(", ")}</span> },
    { key: "status", header: "Status", render: (m) => <StatusPill status={m.status === "active" ? "active" : "suspended"} label={m.status === "active" ? "active" : "disabled"} /> },
    { key: "mfa", header: "Authenticator", render: (m) => (m.mfaEnrolled ? "enrolled" : <span className="text-warning">not set up</span>) },
    {
      key: "sessions",
      header: "Sessions",
      render: (m) => <span className="font-mono text-xs">{m.activeSessions} active{m.lastSeenAt ? `, last seen ${eatDateTime(m.lastSeenAt)}` : ""}</span>,
    },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (m) => (canWrite && selfId ? <StaffActions member={m} selfId={selfId} /> : null) },
  ];
  return <DataTable caption="Staff" columns={columns} data={items} keyExtractor={(m) => m.id} emptyTitle="No staff" emptyPill={{ label: "Empty", variant: "mute" }} />;
}
