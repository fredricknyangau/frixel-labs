"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { useToast } from "@/components/toast";
import { Button, ConfirmDialog, Select } from "@/components/ui";
import { apiSend, withStepUp } from "@/lib/client-api";

/** Grant course access and grant a staff role (the latter asks for a fresh code through ReasonForm). */
export function LearnerActions({
  learnerId,
  courses,
  activeCourses,
  canGrant,
  canPromote,
  isStaff,
}: {
  learnerId: string;
  courses: string[];
  activeCourses: string[];
  canGrant: boolean;
  canPromote: boolean;
  isStaff: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "grant" | "staff">(null);
  const grantable = courses.filter((c) => !activeCourses.includes(c));
  const [course, setCourse] = useState("");
  const [staffRole, setStaffRole] = useState<"instructor" | "admin">("instructor");
  const chosen = course && grantable.includes(course) ? course : (grantable[0] ?? "");

  function done() {
    setMode(null);
    router.refresh();
  }

  return (
    <>
      {canGrant ? <Button onClick={() => setMode("grant")} disabled={grantable.length === 0}>Grant access…</Button> : null}
      {canPromote && !isStaff ? <Button variant="secondary" onClick={() => setMode("staff")}>Grant staff role…</Button> : null}
      <Modal open={mode !== null} onClose={() => setMode(null)} title={mode === "staff" ? "Grant a staff role" : "Grant course access"}>
        {mode === "grant" ? (
          <ReasonForm submit={(reason) => apiSend("POST", `/admin/learners/${learnerId}/access`, { action: "grant", courseSlug: chosen, reason })} confirmLabel="Grant access" onSuccess={done}>
            <Select id="course" label="Course" value={chosen} onChange={(e) => setCourse(e.target.value)}>
              {grantable.map((slug) => <option key={slug} value={slug}>{slug}</option>)}
            </Select>
          </ReasonForm>
        ) : null}
        {mode === "staff" ? (
          <ReasonForm submit={(reason) => apiSend("POST", `/admin/staff/${learnerId}/roles`, { role: staffRole, action: "add", reason })} confirmLabel={`Grant ${staffRole}`} onSuccess={done}>
            <Select id="staff-role" label="Role" value={staffRole} onChange={(e) => setStaffRole(e.target.value as "instructor" | "admin")}>
              <option value="instructor">instructor</option>
              <option value="admin">admin</option>
            </Select>
            <p className="text-sm text-text-secondary">They must set up an authenticator app at next sign-in, which needs a one-time enrolment code from the operator CLI (issue-staff-enrolment). Staff sessions are short (30 minutes idle).</p>
          </ReasonForm>
        ) : null}
      </Modal>
    </>
  );
}

/** Danger zone: revoke access (level 2: named + reason) and suspend / enable the account (level 3: reason + code). */
export function LearnerDanger({
  learnerId,
  name,
  status,
  activeCourses,
  canGrant,
  canDisable,
}: {
  learnerId: string;
  name: string;
  status: "active" | "disabled";
  activeCourses: string[];
  canGrant: boolean;
  canDisable: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<null | "revoke" | "status">(null);
  const [error, setError] = useState<string | null>(null);
  const [course, setCourse] = useState("");
  const chosen = course && activeCourses.includes(course) ? course : (activeCourses[0] ?? "");
  const suspending = status === "active";

  function close() {
    setDialog(null);
    setError(null);
  }

  return (
    <div className="flex flex-wrap gap-3">
      {canGrant ? <Button variant="danger" disabled={activeCourses.length === 0} onClick={() => setDialog("revoke")}>Revoke access…</Button> : null}
      {canDisable ? <Button variant="danger" onClick={() => setDialog("status")}>{suspending ? "Suspend learner…" : "Enable learner…"}</Button> : null}
      <ConfirmDialog
        open={dialog === "revoke"}
        level={2}
        onClose={close}
        title={`Revoke ${chosen} access for ${name}`}
        description={
          <div className="space-y-2">
            <Select id="revoke-course" label="Course" value={chosen} onChange={(e) => setCourse(e.target.value)}>
              {activeCourses.map((slug) => <option key={slug} value={slug}>{slug}</option>)}
            </Select>
            <p>Progress is kept; access can be granted again later.</p>
          </div>
        }
        confirmLabel="Revoke access"
        error={error}
        onConfirm={async (reason) => {
          const res = await apiSend("POST", `/admin/learners/${learnerId}/access`, { action: "revoke", courseSlug: chosen, reason });
          if (!res.ok) return setError(res.message ?? "That did not work.");
          toast("Access revoked.", "ok");
          close();
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={dialog === "status"}
        level={3}
        onClose={close}
        title={suspending ? `Suspend ${name}` : `Enable ${name}`}
        description={suspending ? "They are signed out everywhere and cannot sign in until the account is enabled. Needs a fresh authenticator code." : "They can sign in again. Needs a fresh authenticator code."}
        confirmLabel={suspending ? "Suspend learner" : "Enable learner"}
        confirmTone={suspending ? "danger" : "primary"}
        error={error}
        onConfirm={async (reason, code) => {
          const res = await withStepUp(code ?? "", () => apiSend("POST", `/admin/users/${learnerId}/status`, { status: suspending ? "disabled" : "active", reason }));
          if (!res.ok) return setError(res.code === "step_up_required" ? "Enter a fresh code from your authenticator app." : (res.message ?? "That did not work."));
          toast(suspending ? "Learner suspended." : "Learner enabled.", "ok");
          close();
          router.refresh();
        }}
      />
    </div>
  );
}
