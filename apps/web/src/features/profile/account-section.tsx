"use client";
import { useState } from "react";
import { LogoutButton } from "@/features/auth/logout-button";
import { apiRead, apiSend } from "@/features/study/study-api";
import type { OwnSession } from "@/features/study/types";
import { fieldErrors, type FieldErrors } from "@/lib/field-errors";
import { Field, input, primaryBtn, SaveStatus, secondaryBtn } from "./ui";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Section 5: email, change password (hidden for MFA accounts), signed-in sessions, sign out. */
export function AccountSection({ email, initialSessions }: { email: string; initialSessions: OwnSession[] }) {
  const [current, setCurrent] = useState(""); const [next, setNext] = useState(""); const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false); const [message, setMessage] = useState(""); const [failure, setFailure] = useState("");
  const [mfa, setMfa] = useState("");
  const [sessions, setSessions] = useState(initialSessions);
  const [sessMsg, setSessMsg] = useState(""); const [sessBusy, setSessBusy] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setMessage(""); setFailure(""); setErrors({});
    if (next !== again) { setErrors({ again: "The two new passwords don’t match." }); return; }
    setSaving(true);
    const r = await apiSend("POST", "/auth/password", { currentPassword: current, newPassword: next });
    setSaving(false);
    if (r.ok) { setCurrent(""); setNext(""); setAgain(""); setMessage("Password changed. Your other devices were signed out."); await reload(); return; }
    if (r.status === 409 && r.code === "mfa_account") { setMfa(r.message ?? "Change this password from Frixel Admin"); return; }
    if (r.status === 400) { setErrors(fieldErrors(r.details)); setFailure("Check the fields marked above."); return; }
    if (r.status === 429) { setFailure("Too many attempts. Try again in a few minutes."); return; }
    setFailure(r.message ?? "Could not change your password.");
  }
  async function reload() { const r = await apiRead<OwnSession[]>("/auth/sessions"); if (r.ok) setSessions(r.data); }
  async function revokeOthers() {
    setSessBusy(true); setSessMsg("");
    const r = await apiSend("POST", "/auth/sessions/revoke-others");
    setSessBusy(false);
    if (r.ok) { setSessMsg("Signed out of your other devices."); await reload(); } else setSessMsg(r.message ?? "Could not sign out other devices.");
  }
  async function revoke(id: string) {
    setSessBusy(true); setSessMsg("");
    const r = await apiSend("DELETE", `/auth/sessions/${id}`);
    setSessBusy(false);
    if (r.ok || r.status === 404) { setSessMsg("That device was signed out."); await reload(); } else setSessMsg(r.message ?? "Could not sign that device out.");
  }
  const others = sessions.filter((s) => !s.current).length;
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm">Signed in as <span className="font-mono break-all text-text-primary">{email}</span></p>

      {mfa ? (
        <p role="status" className="rounded-lg border border-border p-4 text-sm text-text-secondary">{mfa}</p>
      ) : (
        <form method="post" onSubmit={change} noValidate className="flex max-w-md flex-col gap-3">
          <h3 className="text-base font-semibold">Change password</h3>
          <Field id="pw-cur" label="Current password" error={errors.currentPassword}><input id="pw-cur" type="password" autoComplete="current-password" aria-describedby="pw-cur-err" aria-invalid={errors.currentPassword ? true : undefined} className={input} value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
          <Field id="pw-new" label="New password" hint="At least 12 characters. A few random words work well." error={errors.newPassword}><input id="pw-new" type="password" autoComplete="new-password" aria-describedby="pw-new-hint pw-new-err" aria-invalid={errors.newPassword ? true : undefined} className={input} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field id="pw-again" label="Repeat the new password" error={errors.again}><input id="pw-again" type="password" autoComplete="new-password" aria-describedby="pw-again-err" aria-invalid={errors.again ? true : undefined} className={input} value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className={primaryBtn} disabled={saving || !current || !next}>Change password</button>
            <SaveStatus saving={saving} message={message} error={failure} />
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold">Signed-in devices</h3>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <span>{s.current ? <strong>This device</strong> : "Another device"}<span className="block text-xs text-text-secondary">Signed in {when(s.createdAt)} · last active {when(s.lastSeenAt)}</span></span>
              {!s.current && <button type="button" className={secondaryBtn} disabled={sessBusy} onClick={() => revoke(s.id)} aria-label={`Sign out the device last active ${when(s.lastSeenAt)}`}>Sign out</button>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={secondaryBtn} disabled={sessBusy || others === 0} onClick={revokeOthers}>Sign out other devices</button>
          <SaveStatus saving={false} message={sessMsg} />
        </div>
      </div>

      <div><LogoutButton label="Sign out" className={secondaryBtn}>Sign out</LogoutButton></div>
    </div>
  );
}
