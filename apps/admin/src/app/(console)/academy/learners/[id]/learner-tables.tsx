"use client";

import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatFull } from "@/lib/format";
import type { LearnerAttemptRow, LearnerProgressRow } from "@/lib/types";

export function ProgressTable({ rows }: { rows: LearnerProgressRow[] }) {
  const columns: DataTableColumn<LearnerProgressRow>[] = [
    { key: "lesson", header: "Lesson", render: (r) => (<div><div className="font-medium">{r.lesson_title}</div><div className="text-xs text-text-secondary">{r.module_title} · <span className="font-mono">{r.course_slug}</span></div></div>) },
    { key: "status", header: "Status", render: (r) => <StatusPill variant={r.status === "completed" ? "ok" : r.status === "in_progress" ? "info" : "mute"}>{r.status.replace(/_/g, " ")}</StatusPill> },
    { key: "opened", header: "First opened (EAT)", render: (r) => <span className="text-xs">{r.first_viewed_at ? eatFull(r.first_viewed_at) : "—"}</span> },
    { key: "done", header: "Completed (EAT)", render: (r) => <span className="text-xs">{r.first_completed_at ? eatFull(r.first_completed_at) : "—"}</span> },
  ];
  return <DataTable caption="Lesson progress" columns={columns} data={rows} keyExtractor={(r) => `${r.course_slug}:${r.lesson_slug}`} emptyTitle="No lessons opened" emptyDescription="Progress appears once the learner opens a lesson." emptyPill={{ label: "Empty", variant: "mute" }} />;
}

export function AttemptsTable({ rows }: { rows: LearnerAttemptRow[] }) {
  const columns: DataTableColumn<LearnerAttemptRow>[] = [
    { key: "lesson", header: "Lesson", render: (r) => <span className="font-mono text-xs">{r.course_slug} / {r.lesson_slug}</span> },
    { key: "n", header: "Attempt", num: true, render: (r) => r.attempt_number },
    { key: "score", header: "Score", num: true, render: (r) => `${r.percent}%` },
    { key: "result", header: "Result", render: (r) => <StatusPill variant={r.passed ? "ok" : "warn"}>{r.passed ? "passed" : "not passed"}</StatusPill> },
    { key: "when", header: "When (EAT)", render: (r) => <span className="text-xs">{eatFull(r.created_at)}</span> },
  ];
  return <DataTable caption="Quiz attempts" columns={columns} data={rows} keyExtractor={(r) => `${r.course_slug}:${r.lesson_slug}:${r.created_at}`} emptyTitle="No quiz attempts" emptyDescription="Attempts appear once the learner submits a quiz." emptyPill={{ label: "Empty", variant: "mute" }} />;
}
