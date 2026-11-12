"use client";

import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatFull, shortSha } from "@/lib/format";
import { CONTENT_STATUS_VARIANT } from "@/lib/page-errors";
import type { PublishRun } from "@/lib/types";

export function PublishRunsTable({ items }: { items: PublishRun[] }) {
  const columns: DataTableColumn<PublishRun>[] = [
    { key: "started", header: "Started (EAT)", render: (r) => <span className="text-xs">{eatFull(r.started_at)}</span> },
    { key: "status", header: "Result", render: (r) => <StatusPill variant={CONTENT_STATUS_VARIANT[r.status] ?? "mute"}>{r.status.replace(/_/g, " ")}</StatusPill> },
    { key: "trigger", header: "Trigger", render: (r) => <span className="font-mono text-xs">{r.actor}</span> },
    { key: "sha", header: "Commit", render: (r) => <span className="font-mono text-xs">{shortSha(r.git_sha)}</span> },
    {
      key: "summary",
      header: "Changes",
      render: (r) => {
        const s = r.summary ?? {};
        if (r.status === "failed") return <span className="block max-w-md whitespace-pre-wrap break-words text-xs text-danger">{r.error ?? "Failed"}</span>;
        if (r.status === "running") return <span className="text-xs text-text-secondary">in progress</span>;
        return (
          <span className="font-mono text-xs">
            {s.courses_created ?? 0} course v · {s.lessons_created ?? 0} lesson v new · {s.lessons_unchanged ?? 0} unchanged · {s.paths ?? 0} paths · {s.guides ?? 0} guides
          </span>
        );
      },
    },
  ];
  return (
    <DataTable
      caption="Publish history"
      columns={columns}
      data={items}
      keyExtractor={(r) => r.id}
      emptyTitle="No publish runs yet"
      emptyDescription="Runs appear after the first publish from CI or the CLI."
      emptyPill={{ label: "Empty", variant: "mute" }}
    />
  );
}
