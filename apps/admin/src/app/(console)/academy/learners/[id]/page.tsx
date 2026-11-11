import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Card, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { CapstoneStatus, Enrolment, Me } from "@/lib/types";
import { LearnerActions } from "./learner-actions";

export const metadata: Metadata = { title: "Learner" };

interface Detail {
  learner: { id: string; email_masked: string; displayName: string; status: "active" | "disabled"; createdAt: string; roles: string[] };
  enrolments: Enrolment[];
  capstone: CapstoneStatus[];
}

export default async function LearnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, me, courses] = await Promise.all([
    apiGet<Detail>(`/admin/learners/${id}`),
    apiGet<Me>("/admin/me"),
    apiGet<{ items: { slug: string }[] }>("/admin/courses"),
  ]);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) notFound();
    return <Alert>{res.status === 403 ? "You do not have access to learners." : "The learner could not be loaded."}</Alert>;
  }
  const { learner, enrolments, capstone } = res.data;
  const perms = me.ok ? me.data.permissions : [];

  return (
    <div className="max-w-3xl space-y-6">
      <p><Link className="text-info underline" href="/learners">All learners</Link></p>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{learner.displayName}</h1>
        <p className="break-all text-text-secondary">{learner.email_masked} · joined {learner.createdAt.slice(0, 10)} · <StatusChip status={learner.status} /></p>
      </div>
      <LearnerActions
        learnerId={learner.id}
        status={learner.status}
        courses={courses.ok ? courses.data.items.map((c) => c.slug) : []}
        activeCourses={enrolments.filter((e) => !e.revokedAt).map((e) => e.courseSlug)}
        canGrant={perms.includes("academy.access:write")}
        canDisable={perms.includes("identity.staff:write")}
        isStaff={learner.roles.includes("instructor") || learner.roles.includes("admin")}
      />
      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Enrolment and progress</h2>
        {enrolments.length === 0 ? <p className="text-text-secondary">No course access.</p> : (
          <ul className="space-y-2">
            {enrolments.map((e) => (
              <li key={e.courseSlug} className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm">{e.courseSlug}</span>
                <progress value={e.completedLessons} max={Math.max(e.totalLessons, 1)} aria-label={`${e.courseSlug} progress`} className="h-2 w-40" />
                <span className="text-sm text-text-secondary">{e.completedLessons}/{e.totalLessons} lessons</span>
                {e.revokedAt ? <StatusChip status="revoked" /> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Capstone</h2>
        {capstone.length === 0 ? <p className="text-text-secondary">No capstone project started.</p> : capstone.map((p) => (
          <div key={p.projectId} className="space-y-2">
            <p>{p.title}{p.lastDefenseOutcome ? <span className="ml-2 font-mono text-xs text-text-secondary">defence: {p.lastDefenseOutcome}</span> : null}</p>
            <ul className="flex flex-wrap gap-2">{p.stages.map((s) => <li key={s.stage} className="font-mono text-xs"><span className="text-text-secondary">{s.stage}. {s.stageKey}</span> <StatusChip status={s.status} /></li>)}</ul>
          </div>
        ))}
      </Card>
    </div>
  );
}
