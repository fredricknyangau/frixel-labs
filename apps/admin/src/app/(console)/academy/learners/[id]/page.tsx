import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RevealEmail } from "@/components/reveal-email";
import { Alert, Card, DetailPage, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { eatDateTime } from "@/lib/format";
import type { CapstoneStatus, Enrolment, LearnerAttemptRow, LearnerProgressRow, Me } from "@/lib/types";
import { LearnerActions, LearnerDanger } from "./learner-actions";
import { AttemptsTable, ProgressTable } from "./learner-tables";

export const metadata: Metadata = { title: "Learner" };

interface Detail {
  learner: { id: string; email_masked: string; displayName: string; status: "active" | "disabled"; createdAt: string; roles: string[] };
  enrolments: Enrolment[];
  capstone: CapstoneStatus[];
  progress?: LearnerProgressRow[];
  attempts?: LearnerAttemptRow[];
}

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "progress", label: "Progress" },
  { key: "attempts", label: "Attempts" },
  { key: "capstone", label: "Capstone" },
] as const;

export default async function LearnerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam! : "overview";
  const [res, me, courses] = await Promise.all([
    apiGet<Detail>(`/admin/learners/${id}`),
    apiGet<Me>("/admin/me"),
    apiGet<{ items: { slug: string }[] }>("/admin/courses"),
  ]);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) notFound();
    return <Alert>{res.status === 403 ? "You do not have access to learners." : "The learner could not be loaded."}</Alert>;
  }
  const { learner, enrolments, capstone, progress = [], attempts = [] } = res.data;
  const perms = me.ok ? me.data.permissions : [];
  const activeCourses = enrolments.filter((e) => !e.revokedAt).map((e) => e.courseSlug);
  const canGrant = perms.includes("academy.access:write");
  const canDisable = perms.includes("identity.staff:write");
  const isStaff = learner.roles.includes("instructor") || learner.roles.includes("admin");

  return (
    <DetailPage
      breadcrumbs={[{ label: "Academy", href: "/academy" }, { label: "Learners", href: "/academy/learners" }, { label: learner.displayName }]}
      eyebrow="Learner"
      title={learner.displayName}
      status={<StatusPill status={learner.status === "active" ? "active" : "suspended"} />}
      subtitle={<span>Joined {eatDateTime(learner.createdAt)} EAT</span>}
      actions={<LearnerActions learnerId={learner.id} courses={courses.ok ? courses.data.items.map((c) => c.slug) : []} activeCourses={activeCourses} canGrant={canGrant} canPromote={canDisable} isStaff={isStaff} />}
      tabs={TABS.map((t) => ({ key: t.key, label: t.label, href: `/academy/learners/${learner.id}?tab=${t.key}`, active: t.key === tab }))}
      dangerZone={canGrant || canDisable ? <LearnerDanger learnerId={learner.id} name={learner.displayName} status={learner.status} activeCourses={activeCourses} canGrant={canGrant} canDisable={canDisable} /> : undefined}
    >
      {tab === "overview" ? (
        <>
          <Card className="space-y-3">
            <h2 className="text-base font-medium">Identity</h2>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-text-secondary">Email</dt>
              <dd><RevealEmail masked={learner.email_masked} path={`/admin/learners/${learner.id}/reveal`} canReveal={perms.includes("academy.pii:reveal")} /></dd>
              <dt className="text-text-secondary">Roles</dt><dd>{learner.roles.join(", ") || "learner"}</dd>
              <dt className="text-text-secondary">Course access</dt><dd>{activeCourses.length ? activeCourses.join(", ") : "none"}</dd>
            </dl>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-base font-medium">What staff can and cannot see</h2>
            <p className="text-sm text-text-secondary">This page shows identity, enrolment, lesson progress and capstone work. Journals, study sessions, focus blocks, lesson notes, preferences, method trials and reflections are private to the learner and are not available to staff.</p>
          </Card>
        </>
      ) : null}
      {tab === "progress" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-medium">Enrolment and progress</h2>
          {enrolments.length === 0 ? <p className="text-text-secondary">No course access.</p> : (
            <ul className="space-y-2">
              {enrolments.map((e) => (
                <li key={e.courseSlug} className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm">{e.courseSlug}</span>
                  <progress value={e.completedLessons} max={Math.max(e.totalLessons, 1)} aria-label={`${e.courseSlug} progress`} className="h-2 w-40" />
                  <span className="text-sm text-text-secondary">{e.completedLessons}/{e.totalLessons} lessons</span>
                  {e.revokedAt ? <StatusPill status="revoked" /> : null}
                </li>
              ))}
            </ul>
          )}
          <h2 className="pt-2 text-base font-medium">Lesson by lesson</h2>
          <ProgressTable rows={progress} />
        </Card>
      ) : null}
      {tab === "attempts" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-medium">Quiz attempts</h2>
          <p className="text-xs text-text-secondary">Scores and outcomes only. The answers a learner gave are not shown to staff.</p>
          <AttemptsTable rows={attempts} />
        </Card>
      ) : null}
      {tab === "capstone" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-medium">Capstone</h2>
          {capstone.length === 0 ? <p className="text-text-secondary">No capstone project started.</p> : capstone.map((p) => (
            <div key={p.projectId} className="space-y-2">
              <p>{p.title}{p.lastDefenseOutcome ? <span className="ml-2 font-mono text-xs text-text-secondary">defence: {p.lastDefenseOutcome}</span> : null}</p>
              <ul className="flex flex-wrap gap-2">{p.stages.map((s) => <li key={s.stage} className="flex items-center gap-1.5 font-mono text-xs"><span className="text-text-secondary">{s.stage}. {s.stageKey}</span> <StatusPill status={s.status} /></li>)}</ul>
            </div>
          ))}
          <p className="text-xs text-text-meta"><Link className="underline" href="/academy/submissions?view=projects">Projects and defences</Link></p>
        </Card>
      ) : null}
    </DetailPage>
  );
}
