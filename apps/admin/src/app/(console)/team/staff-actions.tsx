"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { Button, Select } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import type { StaffMember } from "@/lib/types";
import { EnrolmentCodeAction } from "./enrolment-code";

type Mode = null | "role" | "status" | "mfa";

/** Role changes, disabling and MFA resets: each asks for a reason and, when stale, a fresh authenticator code. */
export function StaffActions({ member, selfId }: { member: StaffMember; selfId: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [role, setRole] = useState<"instructor" | "admin">("instructor");
  const isSelf = member.id === selfId;
  const holds = (r: string) => member.roles.includes(r);
  const action = holds(role) ? "remove" : "add";

  function done() {
    setMode(null);
    router.refresh();
  }

  const title = mode === "role" ? `Change roles: ${member.displayName}` : mode === "status" ? `${member.status === "active" ? "Disable" : "Enable"} ${member.displayName}` : `Reset authenticator: ${member.displayName}`;
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="secondary" onClick={() => setMode("role")} aria-label={`Change roles for ${member.displayName}`}>Roles…</Button>
      {!isSelf ? <Button variant="secondary" onClick={() => setMode("status")} aria-label={`${member.status === "active" ? "Disable" : "Enable"} ${member.displayName}`}>{member.status === "active" ? "Disable…" : "Enable…"}</Button> : null}
      {!isSelf && member.mfaEnrolled ? <Button variant="secondary" onClick={() => setMode("mfa")} aria-label={`Reset MFA for ${member.displayName}`}>Reset MFA…</Button> : null}
      {!isSelf && !member.mfaEnrolled && member.status === "active" ? <EnrolmentCodeAction member={member} /> : null}
      <Modal open={mode !== null} onClose={() => setMode(null)} title={title}>
        {mode === "role" ? (
          <ReasonForm
            submit={(reason) => apiSend("POST", `/admin/staff/${member.id}/roles`, { role, action, reason })}
            confirmLabel={action === "add" ? `Grant ${role}` : `Remove ${role}`}
            tone={action === "add" ? "primary" : "secondary"}
            onSuccess={done}
          >
            <Select id="role" label="Role" value={role} onChange={(e) => setRole(e.target.value as "instructor" | "admin")}>
              <option value="instructor">instructor</option>
              <option value="admin">admin</option>
            </Select>
            <p className="text-sm text-text-secondary">Currently: {member.roles.join(", ")}. This will {action} the {role} role. Removing a role signs the person out everywhere.</p>
          </ReasonForm>
        ) : null}
        {mode === "status" ? (
          <ReasonForm
            submit={(reason) => apiSend("POST", `/admin/users/${member.id}/status`, { status: member.status === "active" ? "disabled" : "active", reason })}
            confirmLabel={member.status === "active" ? "Disable account" : "Enable account"}
            tone="secondary"
            onSuccess={done}
          >
            <p className="text-sm text-text-secondary">{member.status === "active" ? "They are signed out everywhere and cannot sign in." : "They can sign in again."}</p>
          </ReasonForm>
        ) : null}
        {mode === "mfa" ? (
          <ReasonForm submit={(reason) => apiSend("POST", `/admin/staff/${member.id}/mfa/reset`, { reason })} confirmLabel="Reset authenticator" tone="secondary" onSuccess={done}>
            <p className="text-sm text-text-secondary">Removes their authenticator and recovery codes and signs them out. They set up a new one at next sign-in using a new enrolment code: issue it from this page (Enrolment code…) after the reset. Confirm their identity first.</p>
          </ReasonForm>
        ) : null}
      </Modal>
    </div>
  );
}
