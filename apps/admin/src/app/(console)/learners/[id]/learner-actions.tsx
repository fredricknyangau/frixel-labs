"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { Button, Select } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

type Mode = null | "grant" | "revoke" | "status" | "staff";

/** Grant / revoke course access, and disable / enable the account (the latter needs a fresh authenticator code). */
export function LearnerActions({
  learnerId,
  status,
  courses,
  activeCourses,
  canGrant,
  canDisable,
  isStaff,
}: {
  learnerId: string;
  status: "active" | "disabled";
  courses: string[];
  activeCourses: string[];
  canGrant: boolean;
  canDisable: boolean;
  isStaff: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const grantable = courses.filter((c) => !activeCourses.includes(c));
  const [course, setCourse] = useState("");
  const [staffRole, setStaffRole] = useState<"instructor" | "admin">("instructor");
  const chosen = mode === "revoke" ? (course && activeCourses.includes(course) ? course : (activeCourses[0] ?? "")) : course && grantable.includes(course) ? course : (grantable[0] ?? "");

  function done() {
    setMode(null);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-3">
      {canGrant ? <Button onClick={() => setMode("grant")} disabled={grantable.length === 0}>Grant access…</Button> : null}
      {canGrant ? <Button variant="secondary" onClick={() => setMode("revoke")} disabled={activeCourses.length === 0}>Revoke access…</Button> : null}
      {canDisable ? (
        <Button variant="secondary" onClick={() => setMode("status")}>{status === "active" ? "Disable account…" : "Enable account…"}</Button>
      ) : null}
      {canDisable && !isStaff ? <Button variant="secondary" onClick={() => setMode("staff")}>Grant staff role…</Button> : null}
      <Modal open={mode !== null} onClose={() => setMode(null)} title={mode === "staff" ? "Grant a staff role" : mode === "grant" ? "Grant course access" : mode === "revoke" ? "Revoke course access" : status === "active" ? "Disable account" : "Enable account"}>
        {mode === "grant" || mode === "revoke" ? (
          <ReasonForm
            submit={(reason) => apiSend("POST", `/admin/learners/${learnerId}/access`, { action: mode, courseSlug: chosen, reason })}
            confirmLabel={mode === "grant" ? "Grant access" : "Revoke access"}
            tone={mode === "grant" ? "primary" : "secondary"}
            onSuccess={done}
          >
            <Select id="course" label="Course" value={chosen} onChange={(e) => setCourse(e.target.value)}>
              {(mode === "grant" ? grantable : activeCourses).map((slug) => <option key={slug} value={slug}>{slug}</option>)}
            </Select>
            {mode === "revoke" ? <p className="text-sm text-text-secondary">Progress is kept; access can be granted again later.</p> : null}
          </ReasonForm>
        ) : null}
        {mode === "staff" ? (
          <ReasonForm
            submit={(reason) => apiSend("POST", `/admin/staff/${learnerId}/roles`, { role: staffRole, action: "add", reason })}
            confirmLabel={`Grant ${staffRole}`}
            onSuccess={done}
          >
            <Select id="staff-role" label="Role" value={staffRole} onChange={(e) => setStaffRole(e.target.value as "instructor" | "admin")}>
              <option value="instructor">instructor</option>
              <option value="admin">admin</option>
            </Select>
            <p className="text-sm text-text-secondary">They must set up an authenticator app at next sign-in, which needs a one-time enrolment code from the operator CLI (issue-staff-enrolment). Staff sessions are short (30 minutes idle).</p>
          </ReasonForm>
        ) : null}
        {mode === "status" ? (
          <ReasonForm
            submit={(reason) => apiSend("POST", `/admin/users/${learnerId}/status`, { status: status === "active" ? "disabled" : "active", reason })}
            confirmLabel={status === "active" ? "Disable account" : "Enable account"}
            tone="secondary"
            onSuccess={done}
          >
            <p className="text-sm text-text-secondary">{status === "active" ? "The learner is signed out everywhere and cannot sign in until the account is enabled." : "The learner can sign in again."}</p>
          </ReasonForm>
        ) : null}
      </Modal>
    </div>
  );
}
