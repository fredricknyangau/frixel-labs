"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkPanel } from "@/components/invite-link-panel";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Alert, Button, Field, Select } from "@/components/ui";
import { apiSend, withStepUp } from "@/lib/client-api";
import type { IssuedInvite } from "@/lib/types";

/** Creates a single-use staff invite (instructor or admin) after step-up TOTP verification. */
export function InviteStaff() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<IssuedInvite | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"instructor" | "admin">("instructor");
  const [reason, setReason] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    const changed = issued !== null;
    setOpen(false);
    setIssued(null);
    setEmail("");
    setRole("instructor");
    setReason("");
    setCode("");
    setError(null);
    if (changed) router.refresh();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError("Enter an email address.");
    if (reason.trim().length < 3) return setError("Enter a short reason for the audit log.");
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from your authenticator app.");
    setBusy(true);
    setError(null);
    const res = await withStepUp(code.trim(), () =>
      apiSend<{ invite: IssuedInvite }>("POST", "/admin/staff/invites", {
        email: email.trim(),
        role,
        reason: reason.trim(),
      }),
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? "Could not create the staff invite.");
      return;
    }
    setIssued(res.data.invite);
    toast(`Created ${role} invite.`, "ok");
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Invite staff…</Button>
      <Modal open={open} onClose={close} title={issued ? "Staff invite created" : "Invite staff member"}>
        {issued ? (
          <div className="space-y-3">
            <InviteLinkPanel invite={issued} onDone={close} />
            <p className="m-0 text-xs text-text-secondary">
              After they accept the link, issue a one-time authenticator enrolment code from their row in Team &amp; access.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Field id="staff-invite-email" label="Email address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@frixellabs.com" />
            <Select id="staff-invite-role" label="Role" value={role} onChange={(e) => setRole(e.target.value as "instructor" | "admin")}>
              <option value="instructor">instructor</option>
              <option value="admin">admin</option>
            </Select>
            <Field id="staff-invite-reason" label="Reason (recorded in the audit log)" required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="New instructor for Academy cohort" />
            <Field
              id="staff-invite-totp"
              label="Authenticator code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              hint="Fresh 6-digit code required for staff access changes."
            />
            {error ? <Alert>{error}</Alert> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create staff invite"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
