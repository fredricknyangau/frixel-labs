"use client";

import { useEffect, useState } from "react";
import { apiSend } from "@/lib/client-api";

/**
 * Masked address with an audited reveal (academy.pii:reveal, admin only). The full address lives in component state
 * only: it is dropped after 30 s and whenever the view unmounts, and is never logged or put in the URL.
 */
export function RevealEmail({ masked, path, canReveal }: { masked: string; path: string; canReveal: boolean }) {
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!email) return;
    const t = window.setTimeout(() => setEmail(null), 30_000);
    return () => window.clearTimeout(t);
  }, [email]);

  async function reveal() {
    setBusy(true);
    setError(null);
    const res = await apiSend<{ email: string; request_id: string }>("POST", path, {});
    setBusy(false);
    if (res.ok) return setEmail(res.data.email);
    setError(res.status === 429 ? "Too many reveals, try again later" : res.status === 403 ? "You cannot reveal addresses" : "The address could not be revealed");
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="break-all font-mono text-[13px]" data-testid="email-value">{email ?? masked}</span>
      {canReveal && !email ? (
        <button type="button" onClick={reveal} disabled={busy} className="min-h-6 rounded border border-border px-2 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50">
          {busy ? "Revealing…" : "Reveal · logged"}
        </button>
      ) : null}
      {email ? <span className="text-xs text-text-meta">Hidden again in 30 s</span> : null}
      {error ? <span role="alert" className="text-xs text-danger">{error}</span> : null}
    </span>
  );
}
