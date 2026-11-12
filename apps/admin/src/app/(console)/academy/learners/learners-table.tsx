"use client";

import Link from "next/link";
import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import type { LearnerRow } from "@/lib/types";

export function LearnersTable({ items, hasFilters }: { items: LearnerRow[]; hasFilters: boolean }) {
  const columns: DataTableColumn<LearnerRow>[] = [
    {
      key: "learner",
      header: "Learner",
      render: (l) => (
        <div>
          <Link className="text-text-primary underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/learners/${l.id}`}>{l.displayName}</Link>
          <div className="break-all text-xs text-text-secondary">{l.email_masked}</div>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (l) => <StatusPill status={l.status} /> },
    {
      key: "enrolments",
      header: "Access and progress",
      render: (l) =>
        l.enrolments.length === 0 ? (
          <span className="text-text-secondary">no access</span>
        ) : (
          <ul className="space-y-1">
            {l.enrolments.map((e) => (
              <li key={e.courseSlug} className="font-mono text-xs">
                {e.courseSlug}: {e.completedLessons}/{e.totalLessons} lessons{e.revokedAt ? " (revoked)" : ""}
              </li>
            ))}
          </ul>
        ),
    },
  ];
  return (
    <DataTable
      caption="Learners"
      columns={columns}
      data={items}
      keyExtractor={(l) => l.id}
      emptyTitle="No learners yet"
      emptyDescription="Learners appear here once they accept an invite."
      emptyPill={{ label: "Empty", variant: "mute" }}
      hasActiveFilters={hasFilters}
    />
  );
}
