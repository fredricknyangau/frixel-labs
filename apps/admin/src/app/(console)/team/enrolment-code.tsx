"use client";

import { useState } from "react";
import { useToast } from "@/components/toast";
import { Modal } from "@/components/modal";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { apiSend, withStepUp } from "@/lib/client-api";
import { eatDateTime } from "@/lib/format";
import type { StaffMember } from "@/lib/types";

interface IssuedCode {
  code: string;
  expires_at: string;
}

/**
 * Issues the single-use, 24-hour enrolment code a staff member needs to set up their authenticator (ADR-0019).
 * Level 3: reason plus a fresh authenticator code. The code is returned once and lives only in this component's
 * state: it is not logged, not stored in the browser and not shown again.
 */
export function EnrolmentCodeAction({ member }: { member: StaffMember }) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [copied, setCopied] = useState(false);

  function close() {
    setIssued(null);
    setCopied(false);
  }

  return (
    <>
      <Button variant="secondary" onClick={() => { setError(null); setConfirming(true); }} aria-label={`Enrolment code… for ${member.displayName}`}>Enrolment code…</Button>
      <ConfirmDialog
        open={confirming}
        level={3}
        confirmTone="primary"
        onClose={() => setConfirming(false)}
        title={`Issue an enrolment code for ${member.displayName}`}
        description={
          <div className="space-y-2">
            <p className="m-0">A single-use code, valid for 24 hours, that lets them set up their authenticator app. Issuing a new code replaces any earlier unused one.</p>
            <p className="m-0">Give it to them through a channel you trust, not the one that carries their password.</p>
          </div>
        }
        confirmLabel="Issue code"
        error={error}
        onConfirm={async (reason, totp) => {
          const res = await withStepUp(totp ?? "", () => apiSend<IssuedCode>("POST", `/admin/staff/${member.id}/enrolment-code`, { reason }));
          if (!res.ok) {
            setError(
              res.code === "step_up_required" ? "Enter a fresh code from your authenticator app."
              : res.status === 409 ? (res.message ?? "A code cannot be issued for this person.")
              : res.status === 404 ? "This person no longer exists."
              : res.status === 429 ? "Too many attempts. Wait a moment and try again."
              : (res.message ?? "That did not work."),
            );
            return;
          }
          setConfirming(false);
          setIssued(res.data);
          toast("Enrolment code issued and logged.", "ok");
        }}
      />
      <Modal open={issued !== null} onClose={close} title={`Enrolment code for ${member.displayName}`}>
        {issued ? (
          <div className="space-y-4">
            <Alert tone="info">Copy this code now. It will not be shown again and cannot be recovered; issue a new one if it is lost.</Alert>
            <label htmlFor="enrolment-code" className="block text-sm font-medium">Enrolment code</label>
            <input
              id="enrolment-code"
              readOnly
              value={issued.code}
              onFocus={(e) => e.currentTarget.select()}
              className="block min-h-11 w-full rounded-md border border-border bg-surface-2 px-3 font-mono text-xs"
            />
            <p className="text-sm text-text-secondary">Expires {eatDateTime(issued.expires_at)} (Nairobi time). Single use.</p>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(issued.code);
                    setCopied(true);
                  } catch {
                    setCopied(false); // clipboard blocked: the field above is selectable
                  }
                }}
              >
                {copied ? "Copied" : "Copy code"}
              </Button>
              <Button variant="secondary" onClick={close}>Done</Button>
            </div>
            <p role="status" className="sr-only">{copied ? "Code copied to the clipboard" : ""}</p>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
