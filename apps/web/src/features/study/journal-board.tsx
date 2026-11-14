"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Eyebrow, HandTitle } from "./paper";
import { useShell } from "@/features/learn/shell/shell-context";
import { apiSend, rememberedSession, rememberSession } from "./study-api";
import { useDraft } from "./use-draft";
import type { JournalEntry, Session } from "./types";
import { Button } from "@/components/ui/button";
import { Modal } from "@/features/learn/shell/modal";
import { focusBlocksLabel } from "./focus-copy";
import { NotebookPage } from "@/components/notebook";

const FIELDS = [["learned", "Today I learned…"], ["hard", "What was hard…"], ["next", "Next time I will…"]] as const;

/** Journal (#11): three prompts in Caveat on ruled paper. Private to the learner (ADR-0017). Drafts are kept until the server confirms. */
export function JournalBoard({ entries, recap }: { entries: JournalEntry[]; recap: Session | null }) {
  const { userId } = useShell();
  const router = useRouter();
  const [learned, setLearned, c1] = useDraft("journal-learned"); const [hard, setHard, c2] = useDraft("journal-hard"); const [next, setNext, c3] = useDraft("journal-next");
  const vals = { learned, hard, next }; const setters = { learned: setLearned, hard: setHard, next: setNext };
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  // Deleting is permanent, so it asks first (native <dialog> via Modal; focus returns to the Delete button on Cancel).
  const [confirming, setConfirming] = useState<JournalEntry | null>(null);
  const afterDelete = useRef(false);
  const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  // The deleted row (and its button) is gone once the list refreshes, so focus goes to the list heading, or to the page if no notes are left.
  useEffect(() => {
    if (!afterDelete.current) return;
    afterDelete.current = false;
    (document.getElementById("past-h") ?? document.getElementById("main-content"))?.focus();
  }, [entries.length]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!learned.trim() && !hard.trim() && !next.trim()) { setMsg("Write at least one thing first."); return; }
    setBusy(true); setMsg("");
    const body = { learned, hard, next };
    const r = editing ? await apiSend("PUT", `/academy/me/journal/${editing}`, body) : await apiSend("POST", "/academy/me/journal", { ...body, sessionId: recap?.id ?? rememberedSession(userId) ?? undefined });
    setBusy(false);
    if (!r.ok) { setMsg(r.status === 404 && !editing ? "Saved without linking to a session." : "Could not save. Your words are kept on this device; try again."); if (r.status !== 404) return; if (!editing) { const r2 = await apiSend("POST", "/academy/me/journal", body); if (!r2.ok) return; } }
    c1(); c2(); c3(); setLearned(""); setHard(""); setNext(""); setEditing(null); setMsg("Saved. Only you can see it."); router.refresh();
  }
  /** Close the session (no penalty either way). Completing it counts towards this week's target. */
  async function finish(verb: "complete" | "abandon") {
    const sid = recap?.id ?? rememberedSession(userId);
    if (!sid) { setMsg("There is no open session to close."); return; }
    setBusy(true); const r = await apiSend("POST", `/academy/me/sessions/${sid}/${verb}`); setBusy(false);
    if (r.ok) { rememberSession(userId, null); setMsg(verb === "complete" ? "Session finished. Nicely done." : "Session closed. No penalty."); router.refresh(); }
    else setMsg(r.status === 409 ? "That session is already closed." : "Could not close the session. Try again.");
  }
  async function remove(id: string) {
    const r = await apiSend("DELETE", `/academy/me/journal/${id}?permanent=true`);
    setMsg(r.ok ? "Deleted for good." : "Could not delete. Try again."); if (r.ok) { afterDelete.current = true; router.refresh(); }
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 expanded:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="h-fit rounded-2xl border border-border p-5 text-sm" aria-label="This session">
        <p className="text-text-secondary">This session</p>
        {recap ? (
          <dl className="mt-3 space-y-3">
            <div><dt className="text-text-secondary">Goal</dt><dd>{recap.goalText || "No goal written"}</dd></div>
            <div><dt className="text-text-secondary">Method</dt><dd>{recap.method?.name ?? "None chosen"}</dd></div>
            <div><dt className="text-text-secondary">Focus</dt><dd>{recap.recap.focusBlocksCompleted > 0 ? `${focusBlocksLabel(recap.recap.focusBlocksCompleted)} · ${recap.recap.focusMinutes} min` : focusBlocksLabel(0)}</dd></div>
            <div><dt className="text-text-secondary">Quiz</dt><dd>{recap.recap.quiz ? `${recap.recap.quiz.attempts} attempt(s), best ${recap.recap.quiz.bestPercent}%` : "Not taken yet"}</dd></div>
          </dl>
        ) : <p className="mt-2 text-text-secondary">No session yet. You can still write.</p>}
        {recap && (recap.status === "planned" || recap.status === "active") && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button shape="md" disabled={busy} onClick={() => finish("complete")}>Finish session</Button>
            <Button shape="md" variant="outline" surface="paper" disabled={busy} onClick={() => finish("abandon")}>Close without finishing</Button>
          </div>
        )}
        {recap && (recap.status === "completed" || recap.status === "abandoned") && <p className="mt-3 text-text-secondary">This session is {recap.status === "completed" ? "finished" : "closed"}.</p>}
      </aside>
      <div className="space-y-6">
        <NotebookPage as="section" aria-labelledby="j-h">
          <Eyebrow>JOURNAL · PRIVATE TO YOU</Eyebrow>
          <HandTitle id="j-h" as="h2">What stuck today?</HandTitle>
          <form onSubmit={save} noValidate>
            {FIELDS.map(([k, label]) => (
              <div key={k} className="mb-2">
                <label htmlFor={`j-${k}`} className="hand block text-2xl font-bold" style={{ color: "var(--ink-soft)" }}>{label}</label>
                <textarea id={`j-${k}`} rows={2} maxLength={2000} value={vals[k]} onChange={(e) => setters[k](e.target.value)} className="hand-input hand text-[1.6rem]" />
              </div>
            ))}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button shape="md" type="submit" disabled={busy}>{editing ? "Save changes" : "Save entry"}</Button>
              {editing && <Button shape="md" type="button" variant="outline" surface="paper" onClick={() => { setEditing(null); setLearned(""); setHard(""); setNext(""); }}>Cancel edit</Button>}
              <p role="status" className="hand text-2xl">{msg}</p>
            </div>
          </form>
        </NotebookPage>
        {entries.length > 0 && (
          <NotebookPage as="section" aria-labelledby="past-h" className="journal-notebook">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-[1.5px] pb-0.5" style={{ borderColor: "var(--ink)" }}>
              <h2 id="past-h" tabIndex={-1} className="hand text-3xl font-bold focus:outline-none">My study notes</h2>
              <span className="fx-mono-label" style={{ color: "var(--ink-soft)" }}>{entries.length} {entries.length === 1 ? "ENTRY" : "ENTRIES"}</span>
            </div>
            <ol className="mt-4 flex flex-col gap-6">{entries.map((e, n) => (
              <li key={e.id} className="relative pl-[54px]">
                <span aria-hidden="true" className="hand absolute left-0 top-0 flex size-10 items-center justify-center rounded-full border-[2.5px] text-[1.625rem] font-bold" style={{ borderColor: "var(--ink)" }}>{entries.length - n}</span>
                <time className="font-mono text-xs" style={{ color: "var(--ink-soft)" }} dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase()}</time>
                {FIELDS.map(([k, l]) => e[k] && <p key={k} className="ink-body mt-1"><span className="hand hl text-[1.5rem] font-bold">{l.replace("…", ":")}</span> {e[k]}</p>)}
                <div className="mt-2 flex gap-2">
                  <Button shape="md" variant="outline" surface="paper" onClick={() => { setEditing(e.id); setLearned(e.learned); setHard(e.hard); setNext(e.next); window.scrollTo({ top: 0 }); }}>Edit</Button>
                  <Button shape="md" variant="outline" surface="paper" onClick={() => setConfirming(e)} aria-label={`Delete entry from ${new Date(e.createdAt).toLocaleDateString()}`}>Delete</Button>
                </div>
              </li>))}</ol>
          </NotebookPage>
        )}
      </div>
      <Modal open={confirming !== null} onClose={() => setConfirming(null)} label="Delete journal entry" variant="modal">
        {confirming && (
          <div className="flex flex-col gap-4 p-5" role="group" aria-labelledby="del-h">
            <h2 id="del-h" className="m-0 text-lg font-semibold">Delete this entry?</h2>
            <p className="m-0 text-sm text-text-secondary">The entry from {dayLabel(confirming.createdAt)} will be deleted for good. This cannot be undone.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button shape="md" type="button" variant="outline" autoFocus onClick={() => setConfirming(null)}>Cancel</Button>
              <Button shape="md" type="button" disabled={busy} onClick={() => { const id = confirming.id; setConfirming(null); void remove(id); }}>Delete entry</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
