"use client";

import Link from "next/link";
import { DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { eatShort, shortSha } from "@/lib/format";
import { CONTENT_STATUS_VARIANT } from "@/lib/page-errors";
import type { AcademyCourse, AcademyPath } from "@/lib/types";

const pill = (value: string) => <StatusPill variant={CONTENT_STATUS_VARIANT[value] ?? "mute"}>{value.replace(/_/g, " ")}</StatusPill>;

export function CoursesTables({ paths, courses }: { paths: AcademyPath[]; courses: AcademyCourse[] }) {
  const titles = new Map(courses.map((c) => [c.slug, c.title]));

  const pathColumns: DataTableColumn<AcademyPath>[] = [
    {
      key: "path",
      header: "Path",
      render: (p) => (
        <div>
          <div className="font-medium">{p.title}</div>
          <div className="font-mono text-xs text-text-secondary">{p.slug}</div>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (p) => <span className="flex flex-wrap gap-1.5">{pill(p.status)}{pill(p.review_status)}</span> },
    {
      key: "courses",
      header: "Courses in order",
      render: (p) => (
        <ol className="m-0 list-none space-y-0.5 p-0 text-xs">
          {p.courses.map((c) => (
            <li key={c.slug}>
              {c.position}. <Link className="underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/courses/${c.slug}`}>{titles.get(c.slug) ?? c.slug}</Link>
              {c.optional ? <span className="text-text-secondary"> (optional)</span> : null}
            </li>
          ))}
        </ol>
      ),
    },
  ];

  const courseColumns: DataTableColumn<AcademyCourse>[] = [
    {
      key: "course",
      header: "Course",
      render: (c) => (
        <div>
          <Link className="font-medium text-text-primary underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/courses/${c.slug}`}>{c.title}</Link>
          <div className="font-mono text-xs text-text-secondary">{c.slug}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {pill(c.status)}
          {pill(c.review_status)}
          {c.status_label ? <span className="text-xs text-text-secondary">{c.status_label}</span> : null}
        </span>
      ),
    },
    {
      key: "live",
      header: "Live version",
      render: (c) =>
        c.live_version ? (
          <div className="font-mono text-xs">
            <div>v{c.live_version.version} · {shortSha(c.live_version.git_sha)}</div>
            <div className="text-text-secondary">{eatShort(c.live_version.published_at)}</div>
          </div>
        ) : (
          <span className="text-text-secondary">not published</span>
        ),
    },
    { key: "modules", header: "Modules", num: true, render: (c) => c.module_count },
    { key: "lessons", header: "Lessons", num: true, render: (c) => c.lesson_count },
    { key: "enrolments", header: "Active access", num: true, render: (c) => c.active_enrolments },
    { key: "owner", header: "Owner", render: (c) => <span className="text-xs">{c.owner_name}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="h-courses" className="flex flex-col gap-2.5">
        <h2 id="h-courses" className="m-0 text-[15px] font-semibold">Courses</h2>
        <DataTable
          caption="Courses"
          columns={courseColumns}
          data={courses}
          keyExtractor={(c) => c.slug}
          emptyTitle="No courses published"
          emptyDescription="Courses appear here after the first content publish."
          emptyPill={{ label: "Empty", variant: "mute" }}
        />
      </section>
      <section aria-labelledby="h-paths" className="flex flex-col gap-2.5">
        <h2 id="h-paths" className="m-0 text-[15px] font-semibold">Learning paths</h2>
        <DataTable
          caption="Learning paths"
          columns={pathColumns}
          data={paths}
          keyExtractor={(p) => p.slug}
          emptyTitle="No paths yet"
          emptyDescription="Paths are defined in content/academy/paths."
          emptyPill={{ label: "Empty", variant: "mute" }}
        />
      </section>
    </div>
  );
}
