"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Outline, type PagedReader } from "@/features/learn/reader/paged";
import { PencilIcon } from "@/components/ui/icons";

type Tab = "timer" | "pages" | "notes";
const LABEL: Record<Tab, string> = { timer: "Timer", pages: "Pages", notes: "My notes" };

export type NotesState = { items: { id: string; text: string }[]; draft: string; error: string; onDraft: (v: string) => void; onAdd: () => void };

/**
 * The session tools as three tabs: Timer (the focus timer and the session checklist), Pages (the reader's outline, live in the
 * Focus step) and My notes (the learner's own notes on this lesson). Used by the desktop aside and by the phone sheet, so both
 * show the same thing. Every panel stays mounted (hidden when not selected), so the timer's inline confirmation and the note
 * draft are not lost when the learner switches tab. An own session has no lesson, so it shows the timer alone.
 */
export function ToolsPanel({ timer, checklist, reader, onFocusStep, focusAvailable, notes }: {
  timer: ReactNode; checklist: ReactNode;
  /** Outline controls; null when there is no lesson (an own session). */
  reader: PagedReader | null; onFocusStep: boolean; focusAvailable: boolean;
  notes: NotesState | null;
}) {
  const [tab, setTab] = useState<Tab>("timer");
  const tabs: Tab[] = ["timer", ...(reader ? (["pages"] as const) : []), ...(notes ? (["notes"] as const) : [])];
  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    const i = tabs.indexOf(tab);
    const to = e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length] : e.key === "ArrowLeft" ? tabs[(i - 1 + tabs.length) % tabs.length] : e.key === "Home" ? tabs[0] : e.key === "End" ? tabs[tabs.length - 1] : undefined;
    if (!to) return;
    e.preventDefault(); setTab(to); document.getElementById(`tools-tab-${to}`)?.focus();
  }
  return (
    <div className="flex flex-col gap-4">
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Tool tabs" className="flex gap-1">
          {tabs.map((t) => (
            <button key={t} id={`tools-tab-${t}`} type="button" role="tab" aria-selected={tab === t} aria-controls={`tools-panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} onKeyDown={onKey}
              className={`min-h-11 rounded-md px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${tab === t ? "bg-surface-2 font-semibold text-text-primary" : "text-text-secondary hover:text-text-primary"}`}>{LABEL[t]}</button>
          ))}
        </div>
      )}
      <div id="tools-panel-timer" role={tabs.length > 1 ? "tabpanel" : undefined} aria-labelledby={tabs.length > 1 ? "tools-tab-timer" : undefined} hidden={tab !== "timer"} className="flex flex-col gap-4">{timer}{checklist}</div>
      {reader && (
        <div id="tools-panel-pages" role="tabpanel" aria-labelledby="tools-tab-pages" hidden={tab !== "pages"}>
          {onFocusStep
            ? <Outline r={reader} />
            : <p className="m-0 text-sm text-text-secondary">The lesson pages open in the Focus step.{focusAvailable ? "" : " Start your focus block from the Plan step first."}</p>}
        </div>
      )}
      {notes && (
        <div id="tools-panel-notes" role="tabpanel" aria-labelledby="tools-tab-notes" hidden={tab !== "notes"} className="flex flex-col">
          {notes.items.length === 0 && <p className="m-0 text-sm text-text-secondary">Nothing yet. Write what you&rsquo;d tell a friend about this lesson.</p>}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">{notes.items.map((n) => <li key={n.id} className="flex gap-2 text-sm text-text-primary"><PencilIcon className="mt-0.5 flex-none" size={16} />{n.text}</li>)}</ul>
          <div className="mt-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-[0.8125rem] text-text-secondary">Add a note
              <input type="text" maxLength={280} value={notes.draft} onChange={(e) => notes.onDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); notes.onAdd(); } }} className="min-h-11 rounded-md border border-neutral-4 bg-surface-0 p-2.5 text-text-primary" />
            </label>
            <button type="button" onClick={notes.onAdd} className="min-h-11 self-start rounded-md border border-accent px-4 text-sm font-semibold text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Save note</button>
            <p role="alert" className="m-0 text-sm font-semibold text-error-text">{notes.error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
