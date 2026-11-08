"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Alert, Button } from "@/components/ui";
import type { ClientResult } from "@/lib/client-api";

/**
 * Confirm-with-reason: every access-changing action asks for the reason that goes into the audit log.
 * `submit` receives the trimmed reason and returns the API result.
 */
export function ReasonForm<T>({
  submit,
  onSuccess,
  confirmLabel,
  tone = "primary",
  children,
}: {
  submit: (reason: string) => Promise<ClientResult<T>>;
  onSuccess: (data: T) => void;
  confirmLabel: string;
  tone?: "primary" | "secondary";
  children?: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) return setError("Enter a reason. It is recorded in the audit log.");
    setBusy(true);
    setError(null);
    const res = await submit(reason);
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 409 ? (res.message ?? "That action is no longer possible.") : (res.message ?? "That did not work."));
      return;
    }
    onSuccess(res.data);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {children}
      <div className="space-y-1.5">
        <label htmlFor="reason" className="block text-sm font-medium">Reason</label>
        <textarea
          id="reason"
          name="reason"
          required
          maxLength={500}
          rows={3}
          aria-describedby="reason-hint"
          className="block w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-text-primary"
        />
        <p id="reason-hint" className="text-sm text-text-secondary">Recorded in the audit log with your name. Up to 500 characters.</p>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <Button type="submit" variant={tone} disabled={busy} className="w-full">{busy ? "Working…" : confirmLabel}</Button>
    </form>
  );
}

