"use client";
import { useRef, useState } from "react";

export type PortfolioState = "empty" | "private" | "public" | "hidden";

/**
 * The public address in a read-only field plus Copy link and Preview. Copy uses the Clipboard API; when that is refused it
 * selects the address so Ctrl+C works, and says so. "Copied" is announced politely. `live` false (hidden by Frixel) turns
 * Copy and Preview off.
 */
export function CopyLink({ url, live }: { url: string; live: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMsg("Link copied."); }
    catch { field.current?.select(); setMsg("Could not copy automatically. The link is selected: press Ctrl+C (or ⌘C)."); }
  }
  const btn = "inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-text-primary hover:border-neutral-4 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="pf-url" className="text-sm font-medium">Your public link</label>
      <input id="pf-url" ref={field} readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-h-11 w-full rounded-lg border border-border bg-black px-3 font-mono text-sm text-text-primary" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={!live} onClick={copy}>Copy link</button>
        {live ? <a href={url} target="_blank" rel="noopener" className={`${btn} no-underline`}>Preview<span className="sr-only"> (opens in a new tab)</span></a> : <span aria-disabled="true" className={`${btn} cursor-not-allowed opacity-50`}>Preview</span>}
        <p role="status" aria-live="polite" className="text-sm text-accent">{msg}</p>
      </div>
    </div>
  );
}

/**
 * Where the portfolio stands, and how to share it. The public address arrives from the server page (built from the one
 * host configuration, never in the browser). Copy uses the Clipboard API; when that is refused it selects the address so
 * Ctrl+C works, and says so. "Copied" is announced politely. While Frixel has hidden the page, Copy and Preview are off.
 */
export function PortfolioStatus({ state, publicUrl, hiddenReason }: { state: Exclude<PortfolioState, "empty">; publicUrl: string | null; hiddenReason?: string }) {
  const pill = state === "public" ? "border-accent text-accent" : state === "hidden" ? "border-[#F2A07B] text-[#F2A07B]" : "border-neutral-4 text-text-secondary";
  return (
    <section aria-labelledby="pf-status-h" className="flex flex-col gap-4 rounded-xl border border-border p-5 medium:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="pf-status-h" className="text-lg font-semibold">Portfolio status</h2>
        <span className={`rounded-full border px-3 py-0.5 font-mono text-xs ${pill}`}>{state === "public" ? "PUBLIC" : state === "hidden" ? "HIDDEN BY FRIXEL" : "PRIVATE"}</span>
      </div>
      {state === "hidden" && (
        <p role="status" className="rounded-lg border border-[#F2A07B]/60 bg-[#F2A07B]/[0.06] p-4 text-sm" data-testid="hidden-notice">
          Hidden by Frixel for review: {hiddenReason?.trim() || "no reason was recorded"}. The public page shows “not found” until Frixel restores it. You can still edit your choices.
        </p>
      )}
      {state === "private" && <p className="text-sm text-text-secondary">Nothing is shown to anyone until you consent. Choose items below, save, then make it public.</p>}
      {(state === "public" || state === "hidden") && publicUrl && <CopyLink url={publicUrl} live={state === "public"} />}
    </section>
  );
}
