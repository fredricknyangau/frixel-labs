import type { Metadata } from "next";
import { RevealEmail } from "@/components/reveal-email";
import { Card, DetailPage, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { eatDateTime } from "@/lib/format";
import { failureView } from "@/lib/page-errors";
import type { AcademyCoursesResponse, Me, PersonDetail } from "@/lib/types";
import { ExportButton, PersonCourseAccess, PersonDanger } from "./person-actions";

export const metadata: Metadata = { title: "Person" };

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, me] = await Promise.all([apiGet<PersonDetail>(`/admin/people/${id}`), apiGet<Me>("/admin/me")]);
  if (!res.ok) return failureView(res, "this person");
  const p = res.data;
  const perms = me.ok ? me.data.permissions : [];
  const canAccess = perms.includes("academy.access:write");
  const coursesRes = canAccess && perms.includes("academy.catalogue:read") ? await apiGet<AcademyCoursesResponse>("/admin/academy/courses") : null;
  const courseSlugs = coursesRes && coursesRes.ok ? coursesRes.data.courses.map((c) => c.slug) : [];
  const isStaff = p.roles.includes("admin") || p.roles.includes("instructor");
  const isSelf = me.ok && me.data.user.id === p.id;
  const erased = p.display_name === "Erased learner" && p.status === "disabled";
  const canDsar = perms.includes("platform.dsar:write");
  const canErase = canDsar && !isStaff && !isSelf && !erased;
  const isLearner = p.roles.includes("learner");

  return (
    <DetailPage
      breadcrumbs={[{ label: "Frixel Labs", href: "/" }, { label: "People", href: "/people" }, { label: p.display_name }]}
      eyebrow="Person"
      title={p.display_name}
      status={<StatusPill status={p.status === "active" ? "active" : "suspended"} label={erased ? "erased" : p.status} />}
      subtitle={<span>Joined {eatDateTime(p.created_at)} EAT</span>}
      actions={canDsar ? <ExportButton personId={p.id} /> : undefined}
      dangerZone={canErase ? <PersonDanger personId={p.id} name={p.display_name} /> : undefined}
    >
      <Card className="space-y-3">
        <h2 className="m-0 text-base font-medium">Identity</h2>
        <dl className="m-0 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
          <dt className="text-text-secondary">Email</dt>
          <dd className="m-0">
            {isLearner && !erased ? <RevealEmail masked={p.email_masked} path={`/admin/learners/${p.id}/reveal`} canReveal={perms.includes("academy.pii:reveal")} /> : <span className="break-all font-mono text-[13px]">{p.email_masked}</span>}
          </dd>
          <dt className="text-text-secondary">Roles</dt>
          <dd className="m-0">{p.roles.join(", ") || "none"}</dd>
        </dl>
      </Card>
      <Card className="space-y-3">
        <h2 className="m-0 text-base font-medium">Frixel Academy</h2>
        {p.academy ? (
          <dl className="m-0 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-text-secondary">Enrolments</dt><dd className="m-0">{p.academy.enrolments}</dd>
            <dt className="text-text-secondary">Access requests</dt><dd className="m-0">{p.academy.access_requests}</dd>
            <dt className="text-text-secondary">Invites</dt><dd className="m-0">{p.academy.invites}</dd>
            <dt className="text-text-secondary">Portfolio</dt><dd className="m-0">{p.academy.has_portfolio ? "yes" : "no"}</dd>
          </dl>
        ) : (
          <p className="m-0 text-sm text-text-secondary">No Academy activity.</p>
        )}
        <PersonCourseAccess personId={p.id} name={p.display_name} courses={courseSlugs} activeCourses={p.active_courses} canWrite={canAccess && !erased} />
      </Card>
      <Card className="space-y-2">
        <h2 className="m-0 text-base font-medium">Data rights</h2>
        <p className="m-0 text-sm text-text-secondary">
          <strong>Export data</strong> downloads this person&apos;s record (profile, enrolments, progress, quiz attempts and their answers, capstone work, access requests, invites, portfolio and feedback). It never includes the private study data a learner keeps (journal, notes, sessions and similar); learners can download those themselves.
        </p>
        <p className="m-0 text-sm text-text-secondary">
          <strong>Erase personal data</strong> is irreversible and applies to learners only. Staff accounts and your own account cannot be erased here. Every export and erasure is recorded in the audit log.
        </p>
        {erased ? <p className="m-0 text-sm">This person has been erased.</p> : null}
        {isStaff ? <p className="m-0 text-sm">This is a staff account: it cannot be erased here.</p> : null}
        {isSelf ? <p className="m-0 text-sm">This is your own account.</p> : null}
      </Card>
    </DetailPage>
  );
}
