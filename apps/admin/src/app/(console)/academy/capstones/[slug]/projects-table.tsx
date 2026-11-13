"use client";

import Link from "next/link";
import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatFull } from "@/lib/format";
import type { CapstoneProjectRow } from "@/lib/types";

const VARIANT: Record<string, "ok" | "warn" | "info" | "mute"> = { accepted: "ok", submitted: "warn", revision_requested: "info", not_started: "mute" };

export function CapstoneProjectsTable({ items }: { items: CapstoneProjectRow[] }) {
  const columns: DataTableColumn<CapstoneProjectRow>[] = [
    { key: "project", header: "Project", render: (p) => <span className="font-medium">{p.title}</span> },
    { key: "learner", header: "Learner", render: (p) => (<div><Link className="underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/learners/${p.learner.user_id}?tab=capstone`}>{p.learner.display_name}</Link><div className="break-all text-xs text-text-secondary">{p.learner.email_masked}</div></div>) },
    { key: "stage", header: "Current stage", render: (p) => <span className="capitalize">{p.current_stage}. {p.current_stage_key}</span> },
    { key: "status", header: "Status", render: (p) => <StatusPill variant={VARIANT[p.status] ?? "mute"}>{p.status.replace(/_/g, " ")}</StatusPill> },
    { key: "last", header: "Last submission (EAT)", render: (p) => <span className="text-xs">{p.last_submission_at ? eatFull(p.last_submission_at) : "—"}</span> },
    { key: "review", header: <span className="sr-only">Review</span>, render: (p) => (p.status === "submitted" ? <Link className="text-xs text-info underline" href="/academy/submissions">Review in Submissions<span className="sr-only"> for {p.learner.display_name}</span></Link> : null) },
  ];
  return <DataTable caption="Capstone projects" columns={columns} data={items} keyExtractor={(p) => p.project_id} emptyTitle="No projects yet" emptyDescription="Projects appear once a learner starts this capstone." emptyPill={{ label: "Empty", variant: "mute" }} />;
}
