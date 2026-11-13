"use client";

import { DataTable, type DataTableColumn } from "@/components/ui";
import { eatFull, shortSha } from "@/lib/format";
import type { AcademyCourseDetail } from "@/lib/types";

type Version = AcademyCourseDetail["versions"][number];

export function VersionsTable({ versions }: { versions: Version[] }) {
  const columns: DataTableColumn<Version>[] = [
    { key: "version", header: "Version", render: (v) => <span className="font-mono">v{v.version}{v.version === versions[0]?.version ? " (live)" : ""}</span> },
    { key: "published", header: "Published (EAT)", render: (v) => eatFull(v.published_at) },
    { key: "sha", header: "Git commit", render: (v) => <span className="font-mono text-xs">{shortSha(v.git_sha)}</span> },
    { key: "hash", header: "Content hash", render: (v) => <span className="font-mono text-xs text-text-secondary">{v.content_hash.slice(0, 12)}</span> },
  ];
  return <DataTable caption="Course versions" columns={columns} data={versions} keyExtractor={(v) => String(v.version)} emptyTitle="No versions" emptyDescription="Nothing has been published for this course." emptyPill={{ label: "Empty", variant: "mute" }} />;
}
