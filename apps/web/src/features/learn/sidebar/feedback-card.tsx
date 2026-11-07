"use client";
import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { apiSend } from "@/lib/client-api";

type Phase = "idle" | "open" | "sending" | "sent";

/** Pilot feedback (Sidebar board). Text goes to POST /academy/me/feedback; it is never logged by the API. */
export function PilotFeedbackCard({ startOpen = false }: { startOpen?: boolean } = {}) {
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "idle");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const path = usePathname();
  const fieldId = useId();
  const errId = useId();

  async function send() {
    const trimmed = text.trim();
    if (!trimmed) { setError("Write a sentence first, even a short one."); return; }
    setError(""); setPhase("sending");
    const r = await apiSend("POST", "/academy/me/feedback", { text: trimmed, page: path });
    if (r.ok) { setText(""); setPhase("sent"); return; }
    setPhase("open");
    setError(r.status === 429 ? "That is a lot of notes at once. Try again in a few minutes." : "Could not send that. Check your connection and try again.");
  }

  const ghost = "min-h-11 rounded-md border border-neutral-4 bg-transparent px-3 text-[0.8125rem] font-medium text-text-primary hover:border-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <section aria-label="Pilot feedback" className="flex flex-col gap-2.5 rounded-xl border border-border p-3.5">
      <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-accent">PILOT · FREE</p>
      {phase === "idle" && (
        <>
          <p className="text-[0.8125rem] leading-normal text-text-secondary">Tell us what&rsquo;s working and what isn&rsquo;t. It shapes the next module.</p>
          <button type="button" className={ghost} onClick={() => setPhase("open")}>Send feedback</button>
        </>
      )}
      {(phase === "open" || phase === "sending") && (
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="flex flex-col gap-1.5 text-[0.8125rem] text-text-secondary">What should we change?
            <textarea id={fieldId} rows={3} maxLength={2000} value={text} onChange={(e) => { setText(e.target.value); setError(""); }} aria-invalid={error ? true : undefined} aria-describedby={error ? errId : undefined}
              className="resize-y rounded-md border border-neutral-4 bg-black p-2 text-[0.8125rem] text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={phase === "sending"} onClick={send} className="min-h-11 flex-1 rounded-md bg-accent px-3 text-[0.8125rem] font-semibold text-canvas disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{phase === "sending" ? "Sending…" : "Send"}</button>
            <button type="button" className={ghost} onClick={() => { setPhase("idle"); setText(""); setError(""); }}>Cancel</button>
          </div>
          <p id={errId} role="alert" className="text-xs text-[#F2A07B]">{error}</p>
        </div>
      )}
      {phase === "sent" && <p role="status" className="text-[0.8125rem] leading-normal">Thanks. Your note is with the Academy team.</p>}
    </section>
  );
}
