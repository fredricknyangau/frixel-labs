import type { Metadata } from "next";
import { Alert, Chip, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me, StaffMember } from "@/lib/types";
import { StaffActions } from "./staff-actions";

export const metadata: Metadata = { title: "Team & access" };

export default async function TeamPage() {
  const [res, me] = await Promise.all([apiGet<{ items: StaffMember[] }>("/admin/staff"), apiGet<Me>("/admin/me")]);
  if (!res.ok) return <div className="space-y-4"><h1 className="text-2xl font-semibold tracking-tight">Team &amp; access</h1><Alert>{res.status === 403 ? "You do not have access to the team list." : "The team could not be loaded."}</Alert></div>;
  const canWrite = me.ok && me.data.permissions.includes("identity.staff:write");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Team &amp; access</h1>
      <p className="text-text-secondary">Staff need an authenticator app. Role changes, disabling and authenticator resets ask for a fresh code. After a reset, or for a new staff member, the operator issues an enrolment code with the CLI. To make a learner staff, open them under Learners.</p>
      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full min-w-[820px] text-left text-sm">
          <caption className="sr-only">Staff</caption>
          <thead className="bg-surface-1 text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Person</th>
              <th scope="col" className="px-3 py-2 font-medium">Roles</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
              <th scope="col" className="px-3 py-2 font-medium">Authenticator</th>
              <th scope="col" className="px-3 py-2 font-medium">Sessions</th>
              <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {res.data.items.map((m) => (
              <tr key={m.id} className="border-t border-border align-top">
                <td className="px-3 py-2">{m.displayName}{me.ok && m.id === me.data.user.id ? <span className="ml-2 font-mono text-xs text-text-secondary">you</span> : null}<div className="break-all text-text-secondary">{m.email}</div></td>
                <td className="px-3 py-2"><ul className="flex flex-wrap gap-1">{m.roles.map((r) => <li key={r}><Chip>{r}</Chip></li>)}</ul></td>
                <td className="px-3 py-2"><StatusChip status={m.status === "active" ? "open" : "revoked"} /> <span className="sr-only">{m.status}</span></td>
                <td className="px-3 py-2">{m.mfaEnrolled ? "enrolled" : <span className="text-warning">not set up</span>}</td>
                <td className="px-3 py-2 font-mono text-xs">{m.activeSessions} active{m.lastSeenAt ? `, last seen ${m.lastSeenAt.slice(0, 16).replace("T", " ")}` : ""}</td>
                <td className="px-3 py-2 text-right">{canWrite && me.ok ? <StaffActions member={m} selfId={me.data.user.id} /> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
