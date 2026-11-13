"use client";

import Link from "next/link";
import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatFull } from "@/lib/format";
import type { PersonRow } from "@/lib/types";

export function PeopleTable({ items, hasFilters }: { items: PersonRow[]; hasFilters: boolean }) {
  const columns: DataTableColumn<PersonRow>[] = [
    {
      key: "person",
      header: "Person",
      render: (p) => (
        <div>
          <Link className="text-text-primary underline decoration-border underline-offset-2 hover:decoration-accent" href={`/people/${p.id}`}>{p.display_name}</Link>
          <div className="break-all text-xs text-text-secondary">{p.email_masked}</div>
        </div>
      ),
    },
    { key: "roles", header: "Roles", render: (p) => <span className="font-mono text-xs">{p.roles.join(", ") || "none"}</span> },
    { key: "status", header: "Status", render: (p) => <StatusPill status={p.status === "active" ? "active" : "suspended"} label={p.status} /> },
    { key: "areas", header: "Products", render: (p) => (p.areas.length ? <span className="text-xs">{p.areas.join(", ")}</span> : <span className="text-xs text-text-secondary">none</span>) },
    { key: "joined", header: "Joined (EAT)", render: (p) => <span className="text-xs">{eatFull(p.created_at)}</span> },
  ];
  return (
    <DataTable
      caption="People"
      columns={columns}
      data={items}
      keyExtractor={(p) => p.id}
      emptyTitle="No accounts yet"
      emptyDescription="Accounts appear here once someone accepts an invite."
      emptyPill={{ label: "Empty", variant: "mute" }}
      hasActiveFilters={hasFilters}
    />
  );
}
