"use client";

import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatDateTime } from "@/lib/format";
import type { Invite } from "@/lib/types";
import { InviteRowActions } from "./invite-actions";

export function InvitesTable({ items, canWrite, status }: { items: Invite[]; canWrite: boolean; status: string }) {
  const columns: DataTableColumn<Invite>[] = [
    {
      key: "email",
      header: "Email",
      render: (i) => (
        <span className="break-all">
          {i.email_masked}
          {i.role !== "learner" ? <span className="ml-2 font-mono text-xs text-text-secondary">{i.role}</span> : null}
        </span>
      ),
    },
    { key: "courseSlug", header: "Course", render: (i) => <span className="font-mono text-xs">{i.courseSlug ?? "none"}</span> },
    { key: "status", header: "Status", render: (i) => <StatusPill status={i.status} /> },
    { key: "expiresAt", header: "Expires (EAT)", render: (i) => <span className="font-mono text-xs">{eatDateTime(i.expiresAt)}</span> },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (i) => (canWrite ? <InviteRowActions invite={i} /> : null) },
  ];
  return (
    <DataTable
      caption="Invites"
      columns={columns}
      data={items}
      keyExtractor={(i) => i.id}
      emptyTitle="No invites"
      emptyDescription={status === "all" ? "Create an invite to onboard a learner." : `No invites with status ${status}.`}
      emptyPill={{ label: "Empty", variant: "mute" }}
    />
  );
}
