"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { useToast } from "@/components/toast";
import { Alert, Button, ConfirmDialog, Select } from "@/components/ui";
import { apiSend, withStepUp } from "@/lib/client-api";

/** Downloads the staff data-access export. The file is audited on the server before it is returned. */
export function ExportButton({ personId }: { personId: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/people/${personId}/export`, { method: "POST", credentials: "same-origin", headers: { "X-Frixel-Request": "1" } });
      if (!res.ok) {
        setError(res.status === 429 ? "Too many exports just now. Try again in a few minutes." : res.status === 403 ? "You cannot export personal data." : res.status === 404 ? "This person no longer exists." : "The export failed. Try again.");
        return;
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "frixel-export.json";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("Export downloaded and logged.", "ok");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={download} disabled={busy}>{busy ? "Preparing…" : "Export data"}</Button>
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}

/** Danger zone: irreversible erasure, level 3 (reason, the person's typed email, a fresh authenticator code). */
export function PersonDanger({ personId, name }: { personId: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="danger" onClick={() => { setError(null); setOpen(true); }}>Erase personal data…</Button>
        <span className="text-xs text-text-secondary">Irreversible. Deletes private study data, feedback and the portfolio, and anonymises the account.</span>
      </div>
      <ConfirmDialog
        open={open}
        level={3}
        onClose={() => setOpen(false)}
        title={`Erase ${name}'s personal data`}
        description={
          <div className="space-y-2">
            <p className="m-0">This cannot be undone. Their journal, notes, study sessions, decision records, pilot feedback and portfolio are deleted, their sign-in is removed and the account becomes &ldquo;Erased learner&rdquo;. Course progress and submitted work stay, unlinked from their name.</p>
            <p className="m-0">Reveal their email on this page (it is logged), then type it below to confirm.</p>
          </div>
        }
        confirmLabel="Erase personal data"
        typedField={{ label: "Type the person's email address to confirm", placeholder: "name@example.com" }}
        error={error}
        onConfirm={async (reason, code, typed) => {
          const res = await withStepUp(code ?? "", () => apiSend("POST", `/admin/people/${personId}/erase`, { reason, confirm_email: typed ?? "" }));
          if (!res.ok) {
            setError(
              res.code === "step_up_required" ? "Enter a fresh code from your authenticator app."
              : res.status === 400 ? "That is not this person's email address."
              : res.status === 409 ? (res.message ?? "This person cannot be erased.")
              : res.status === 404 ? "This person no longer exists."
              : res.status === 429 ? "Too many attempts. Wait a few minutes."
              : (res.message ?? "That did not work."),
            );
            return;
          }
          toast("Personal data erased.", "ok");
          setOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}

/** Grant or revoke Academy course access for any person (including staff/self). Every change is audited with a reason. */
export function PersonCourseAccess({
  personId,
  name,
  courses,
  activeCourses,
  canWrite,
}: {
  personId: string;
  name: string;
  courses: string[];
  activeCourses: string[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [grantOpen, setGrantOpen] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const grantable = courses.filter((c) => !activeCourses.includes(c));
  const [selected, setSelected] = useState("");
  const chosen = selected && grantable.includes(selected) ? selected : (grantable[0] ?? "");

  return (
    <div className="space-y-3 border-t border-border-card pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">Course access</span>
        {canWrite ? (
          <Button onClick={() => setGrantOpen(true)} disabled={grantable.length === 0}>
            Grant course access…
          </Button>
        ) : null}
      </div>
      {activeCourses.length > 0 ? (
        <ul className="m-0 list-none space-y-2 p-0 text-sm">
          {activeCourses.map((slug) => (
            <li key={slug} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-card bg-surface-1 px-3 py-2">
              <span className="font-mono text-xs">{slug}</span>
              {canWrite ? (
                <Button variant="danger" onClick={() => { setRevokeError(null); setRevoking(slug); }}>
                  Revoke…
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-text-secondary">No active course access.</p>
      )}

      <Modal open={grantOpen} onClose={() => setGrantOpen(false)} title={`Grant course access to ${name}`}>
        <ReasonForm
          submit={(reason) => apiSend("POST", `/admin/people/${personId}/access`, { action: "grant", courseSlug: chosen, reason })}
          confirmLabel="Grant access"
          onSuccess={() => {
            setGrantOpen(false);
            toast(`Granted access to ${chosen}.`, "ok");
            router.refresh();
          }}
        >
          <Select id="person-course" label="Course" value={chosen} onChange={(e) => setSelected(e.target.value)}>
            {grantable.map((slug) => (
              <option key={slug} value={slug}>{slug}</option>
            ))}
          </Select>
        </ReasonForm>
      </Modal>

      <ConfirmDialog
        open={revoking !== null}
        level={2}
        onClose={() => setRevoking(null)}
        title={`Revoke ${revoking ?? ""} access for ${name}`}
        description="Progress is kept; access can be granted again later."
        confirmLabel="Revoke access"
        error={revokeError}
        onConfirm={async (reason) => {
          if (!revoking) return;
          const res = await apiSend("POST", `/admin/people/${personId}/access`, { action: "revoke", courseSlug: revoking, reason });
          if (!res.ok) {
            setRevokeError(res.status === 409 ? "This person no longer has active access. Reload the page." : (res.message ?? "That did not work."));
            return;
          }
          toast(`Revoked access to ${revoking}.`, "ok");
          setRevoking(null);
          router.refresh();
        }}
      />
    </div>
  );
}
