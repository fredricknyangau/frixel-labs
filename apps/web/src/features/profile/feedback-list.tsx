"use client";
import { useState } from "react";
import { apiRead } from "@/features/study/study-api";
import type { FeedbackItem, FeedbackStatus } from "@/features/study/types";
import { secondaryBtn } from "./ui";

const LABEL: Record<FeedbackStatus, string> = { received: "Received", planned: "Planned", done: "Done", not_planned: "Not planned" };
const TONE: Record<FeedbackStatus, string> = { received: "border-neutral-4 text-text-secondary", planned: "border-info text-info", done: "border-accent text-accent", not_planned: "border-neutral-4 text-text-secondary" };
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
type Page = { items: FeedbackItem[]; nextCursor: string | null };

/**
 * "Your feedback": the learner's own notes with where each stands (ADR-0024). The staff note is never part of the response.
 * Newest first, 20 at a time with "Show more".
 */
export function FeedbackList({ initial }: { initial: Page }) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function more() {
    if (!cursor) return;
    setBusy(true); setError("");
    const r = await apiRead<Page>(`/academy/me/feedback?cursor=${encodeURIComponent(cursor)}`);
    setBusy(false);
    if (!r.ok) { setError("Could not load more. Try again."); return; }
    setItems((x) => [...x, ...r.data.items]); setCursor(r.data.nextCursor);
  }
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base font-semibold">Your feedback</h3>
      {items.length === 0 ? (
        <p className="text-sm text-text-secondary" data-testid="feedback-empty">You haven’t sent feedback yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" data-testid="feedback-list">
          {items.map((f) => (
            <li key={f.id} className="flex flex-col gap-1.5 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem] ${TONE[f.status]}`}>{LABEL[f.status]}</span>
                <span className="text-xs text-text-secondary">Sent {date(f.createdAt)}{f.updatedAt !== f.createdAt ? ` · updated ${date(f.updatedAt)}` : ""}</span>
              </div>
              <p className="m-0 whitespace-pre-wrap break-words">{f.text}</p>
            </li>
          ))}
        </ul>
      )}
      {cursor && <div><button type="button" className={secondaryBtn} disabled={busy} onClick={more}>{busy ? "Loading…" : "Show more"}</button></div>}
      <p role="alert" className="text-[0.8125rem] font-semibold text-danger">{error}</p>
    </div>
  );
}
