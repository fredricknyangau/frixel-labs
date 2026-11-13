"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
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
