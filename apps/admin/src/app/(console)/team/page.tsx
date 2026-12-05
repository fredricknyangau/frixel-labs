import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me, StaffMember } from "@/lib/types";
import { InviteStaff } from "./invite-staff";
import { TeamTable } from "./team-table";

export const metadata: Metadata = { title: "Team & access" };

/**
 * Reference copy of the ADR-0019 role map for people reading the console. It is NOT used for any decision:
 * the API enforces permissions on every route. Update it when apps/api identity/domain/permissions.ts changes.
 */
const ROWS: Array<{ permission: string; what: string; instructor: boolean }> = [
  { permission: "academy.requests:read", what: "See access requests", instructor: false },
  { permission: "academy.requests:decide", what: "Approve or reject requests", instructor: false },
  { permission: "academy.invites:read", what: "See invites", instructor: false },
  { permission: "academy.invites:write", what: "Create, revoke and reissue invites", instructor: false },
  { permission: "academy.learners:read", what: "See learners and progress", instructor: true },
  { permission: "academy.pii:reveal", what: "Reveal a full email address (logged)", instructor: false },
  { permission: "academy.access:write", what: "Grant or revoke course access", instructor: false },
  { permission: "academy.submissions:read", what: "See submissions", instructor: true },
  { permission: "academy.submissions:review", what: "Review submissions", instructor: true },
  { permission: "academy.submissions:defense", what: "Record project defences", instructor: true },
  { permission: "academy.catalogue:read", what: "See courses, enrolment counts, capstones and content publishing", instructor: true },
  { permission: "academy.insights:read", what: "See learning signals and the outcomes preview", instructor: true },
  { permission: "academy.feedback:read", what: "Read learner feedback", instructor: false },
  { permission: "academy.feedback:triage", what: "Triage learner feedback", instructor: false },
  { permission: "academy.portfolios:read", what: "See public portfolios", instructor: false },
  { permission: "academy.portfolios:moderate", what: "Hide or unhide a public portfolio", instructor: false },
  { permission: "academy.requests:export", what: "Export access requests as CSV", instructor: false },
  { permission: "identity.staff:read", what: "See the team", instructor: false },
  { permission: "identity.staff:write", what: "Change roles, suspend, reset authenticators", instructor: false },
  { permission: "identity.sessions:revoke-own", what: "Revoke your own sessions", instructor: true },
  { permission: "platform.audit:read", what: "Read the audit log", instructor: false },
  { permission: "platform.products:read", what: "See product health", instructor: false },
  { permission: "platform.people:read", what: "See every account", instructor: false },
  { permission: "platform.dsar:write", what: "Export a person's data and erase a learner's personal data", instructor: false },
];

export default async function TeamPage() {
  const [res, me] = await Promise.all([apiGet<{ items: StaffMember[] }>("/admin/staff"), apiGet<Me>("/admin/me")]);
  if (!res.ok) return <div className="space-y-4"><h1 className="text-2xl font-semibold tracking-tight">Team &amp; access</h1><Alert>{res.status === 403 ? "You do not have access to the team list." : "The team could not be loaded."}</Alert></div>;
  const canWrite = me.ok && me.data.permissions.includes("identity.staff:write");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2 max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight">Team &amp; access</h1>
          <p className="text-sm text-text-secondary">Staff need an authenticator app. Role changes, suspensions, invites and authenticator resets ask for a fresh code. After a new staff member accepts their invite (or after a reset), issue a single-use enrolment code from their row (Enrolment code…).</p>
        </div>
        {canWrite ? <InviteStaff /> : null}
      </div>
      <TeamTable items={res.data.items} selfId={me.ok ? me.data.user.id : null} canWrite={canWrite} />
      <section aria-labelledby="perm-heading" className="space-y-3">
        <h2 id="perm-heading" className="text-base font-medium">What each role can do</h2>
        <p className="text-sm text-text-secondary">Read-only. Admin holds every permission; instructor holds the ones marked below. Learners hold none.</p>
        <div role="region" aria-labelledby="perm-heading" tabIndex={0} className="overflow-x-auto rounded-[10px] border border-border-card bg-surface-0">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <caption className="sr-only">Permissions by role</caption>
            <thead>
              <tr className="border-b border-border-card">
                <th scope="col" className="h-[34px] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-meta">Permission</th>
                <th scope="col" className="h-[34px] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-meta">Allows</th>
                <th scope="col" className="h-[34px] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-meta">Instructor</th>
                <th scope="col" className="h-[34px] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-meta">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {ROWS.map((r) => (
                <tr key={r.permission}>
                  <td className="px-3.5 py-2 font-mono text-xs text-text-primary">{r.permission}</td>
                  <td className="px-3.5 py-2 text-[13px] text-text-secondary">{r.what}</td>
                  <td className="px-3.5 py-2 text-[13px] text-text-secondary">{r.instructor ? "yes" : <span className="text-text-meta">no</span>}</td>
                  <td className="px-3.5 py-2 text-[13px] text-text-secondary">yes</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
