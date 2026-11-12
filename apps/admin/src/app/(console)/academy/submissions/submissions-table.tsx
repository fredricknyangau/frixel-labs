"use client";

import Link from "next/link";
import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatDateTime } from "@/lib/format";
import type { ProjectRow, Submission } from "@/lib/types";
import { DefenseDialog } from "./defense-dialog";
import { ReviewDialog } from "./review-dialog";

export function SubmissionsTable({ items, rubric, status, canReview }: { items: Submission[]; rubric: string[]; status: "pending" | "reviewed"; canReview: boolean }) {
  const columns: DataTableColumn<Submission>[] = [
    { key: "submittedAt", header: "Submitted (EAT)", render: (s) => <span className="font-mono text-xs">{eatDateTime(s.submittedAt)}</span> },
    { key: "learner", header: "Learner", render: (s) => <Link className="underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/learners/${s.learner.id}`}>{s.learner.displayName}</Link> },
    { key: "stage", header: "Stage", render: (s) => <span className="font-mono text-xs">{s.stage} {s.stageKey} v{s.version}</span> },
    {
      key: "detail",
      header: status === "pending" ? "Message" : "Review",
      className: "max-w-md",
      render: (s) =>
        s.review ? (
          <div>
            <StatusPill status={s.review.decision === "accepted" ? "approved" : "pending"} label={s.review.decision.replace("_", " ")} />
            <div className="mt-1 text-text-secondary">{s.review.feedback}</div>
          </div>
        ) : (
          <span className="line-clamp-3">{s.message}</span>
        ),
    },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (s) => (status === "pending" && canReview ? <ReviewDialog submission={s} rubric={rubric} /> : null) },
  ];
  return (
    <DataTable
      caption="Submissions"
      columns={columns}
      data={items}
      keyExtractor={(s) => s.id}
      emptyTitle={status === "pending" ? "Nothing waiting" : "No reviewed submissions yet"}
      emptyDescription={status === "pending" ? "New submissions appear here when learners send them." : "Reviewed work will be listed here."}
      emptyPill={status === "pending" ? { label: "Done", variant: "ok" } : { label: "Empty", variant: "mute" }}
    />
  );
}

export function ProjectsTable({ items, canDefend }: { items: ProjectRow[]; canDefend: boolean }) {
  const columns: DataTableColumn<ProjectRow>[] = [
    { key: "learner", header: "Learner", render: (p) => p.learner.displayName },
    { key: "title", header: "Project", render: (p) => <div>{p.title}<div className="text-xs text-text-secondary">{p.definitionTitle}</div></div> },
    { key: "stages", header: "Stages accepted", render: (p) => <span className="font-mono text-xs">{p.stages.filter((s) => s.status === "accepted").length}/{p.stages.length}</span> },
    { key: "defenses", header: "Defences", render: (p) => <span className="font-mono text-xs">{p.defenses.length === 0 ? "none" : p.defenses.map((d) => `${d.format}: ${d.outcome}`).join(", ")}</span> },
    { key: "actions", header: <span className="sr-only">Actions</span>, className: "text-right", render: (p) => (canDefend ? <DefenseDialog project={p} /> : null) },
  ];
  return (
    <DataTable
      caption="Capstone projects"
      columns={columns}
      data={items}
      keyExtractor={(p) => p.id}
      emptyTitle="No capstone projects yet"
      emptyDescription="Projects appear once a learner starts a capstone."
      emptyPill={{ label: "Empty", variant: "mute" }}
    />
  );
}
