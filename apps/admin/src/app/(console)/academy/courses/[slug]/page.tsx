import type { Metadata } from "next";
import Link from "next/link";
import { Card, DetailPage, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { shortSha } from "@/lib/format";
import { CONTENT_STATUS_VARIANT, failureView } from "@/lib/page-errors";
import type { AcademyCourseDetail, CourseEnrolment, Me } from "@/lib/types";
import { EnrolmentsTable } from "./enrolments-table";
import { VersionsTable } from "./versions-table";

export const metadata: Metadata = { title: "Course" };

const TABS = [
  { key: "modules", label: "Modules & lessons" },
  { key: "enrolments", label: "Enrolments" },
  { key: "versions", label: "Versions" },
] as const;

type Params = { tab?: string; status?: string; cursor?: string };

export default async function CoursePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Params> }) {
  const { slug } = await params;
  const q = await searchParams;
  const tab = TABS.some((t) => t.key === q.tab) ? q.tab! : "modules";
  const status = q.status === "revoked" || q.status === "all" ? q.status : "active";

  const [res, me] = await Promise.all([apiGet<AcademyCourseDetail>(`/admin/academy/courses/${encodeURIComponent(slug)}`), apiGet<Me>("/admin/me")]);
  if (!res.ok) return failureView(res, "this course");
  const { course, modules, versions } = res.data;
  const perms = me.ok ? me.data.permissions : [];

  const base = `/academy/courses/${course.slug}`;
  const enrolmentQuery = new URLSearchParams({ status, limit: "25" });
  if (q.cursor) enrolmentQuery.set("cursor", q.cursor);
  const enrolments =
    tab === "enrolments" && perms.includes("academy.learners:read")
      ? await apiGet<{ items: CourseEnrolment[]; next_cursor: string | null }>(`/admin/academy/courses/${encodeURIComponent(slug)}/enrolments?${enrolmentQuery}`)
      : null;

  return (
    <DetailPage
      breadcrumbs={[{ label: "Academy", href: "/academy" }, { label: "Courses", href: "/academy/courses" }, { label: course.title }]}
      eyebrow="Course"
      title={course.title}
      status={
        <span className="flex flex-wrap gap-1.5">
          <StatusPill variant={CONTENT_STATUS_VARIANT[course.status] ?? "mute"}>{course.status.replace(/_/g, " ")}</StatusPill>
          <StatusPill variant={CONTENT_STATUS_VARIANT[course.review_status] ?? "mute"}>{course.review_status.replace(/_/g, " ")}</StatusPill>
        </span>
      }
      subtitle={
        <span>
          <span className="font-mono">{course.slug}</span> · {course.module_count} modules · {course.lesson_count} lessons · {course.active_enrolments} with access ·{" "}
          {course.live_version ? <>live v{course.live_version.version} ({shortSha(course.live_version.git_sha)})</> : "not published"} · owner {course.owner_name}
        </span>
      }
      tabs={TABS.map((t) => ({ key: t.key, label: t.label, href: `${base}?tab=${t.key}`, active: t.key === tab, count: t.key === "enrolments" ? course.active_enrolments : t.key === "versions" ? versions.length : undefined }))}
    >
      {course.summary ? <p className="m-0 text-sm text-text-secondary">{course.summary}</p> : null}

      {tab === "modules" ? (
        modules.length === 0 ? (
          <Card><p className="m-0 text-sm text-text-secondary">This course has no modules yet.</p></Card>
        ) : (
          modules.map((m) => (
            <Card key={m.slug} className="space-y-3">
              <h2 className="m-0 text-base font-medium">{m.position}. {m.title}</h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {m.lessons.map((l) => (
                  <li key={l.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-card pt-2 first:border-0 first:pt-0 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{l.position}. {l.title}</span>
                      <span className="ml-2 font-mono text-xs text-text-secondary">{l.slug} · {l.estimated_minutes} min</span>
                    </span>
                    {l.live_version ? (
                      <span className="flex items-center gap-2 font-mono text-xs">
                        <StatusPill variant={CONTENT_STATUS_VARIANT[l.live_version.review_status] ?? "mute"}>{l.live_version.review_status.replace(/_/g, " ")}</StatusPill>
                        v{l.live_version.version} · {shortSha(l.live_version.git_sha)}
                      </span>
                    ) : (
                      <span className="text-xs text-text-secondary">not published</span>
                    )}
                    <span className="w-44 text-xs text-text-secondary">
                      {l.assessment ? `Quiz: ${l.assessment.question_count} questions, pass ${l.assessment.pass_mark_percent}%${l.assessment.attempts_allowed ? `, ${l.assessment.attempts_allowed} attempts` : ""}` : "No quiz"}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ))
        )
      ) : null}

      {tab === "enrolments" ? (
        !enrolments ? (
          failureView({ ok: false, status: 403 }, "enrolments")
        ) : !enrolments.ok ? (
          failureView(enrolments, "enrolments")
        ) : (
          <>
            <EnrolmentsTable
              courseSlug={course.slug}
              items={enrolments.data.items}
              status={status}
              canWrite={perms.includes("academy.access:write")}
            />
            {enrolments.data.next_cursor ? (
              <Link className="inline-flex min-h-11 items-center text-info underline" href={`${base}?tab=enrolments&status=${status}&cursor=${enrolments.data.next_cursor}`}>Older enrolments</Link>
            ) : null}
          </>
        )
      ) : null}

      {tab === "versions" ? (
        <VersionsTable versions={versions} />
      ) : null}
    </DetailPage>
  );
}
