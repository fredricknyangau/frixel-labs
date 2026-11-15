"use client";
import { useState } from "react";
import { PencilIcon } from "@/components/ui/icons";
import { apiSend } from "@/lib/client-api";

type Note = { id: string; text: string };

/**
 * The learner's own notes on a lesson, each with Edit and Delete (the API has always had both; the page was append-only).
 * Edit is inline (Enter saves, Escape cancels); Delete asks once. `tone`: "paper" for the notebook page (handwriting, ink tokens),
 * "dark" for the session tools panel. Changes go to the server first and the list updates only when it answers.
 */
export function NotesList({ items, lessonId, tone, onChange }: { items: Note[]; lessonId: string; tone: "paper" | "dark"; onChange: (next: Note[]) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const path = (id: string) => `/academy/me/lessons/${lessonId}/notes/${id}`;
  const paper = tone === "paper";
  const btn = paper
    ? "min-h-11 rounded-md border border-[var(--ink)] px-3 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
    : "min-h-11 rounded-md border border-neutral-4 px-3 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  async function save(id: string) {
    const text = draft.trim(); if (!text) { setErr("A note cannot be empty. Delete it instead."); return; }
    const r = await apiSend<Note>("PUT", path(id), { text });
    if (!r.ok) { setErr(r.message ?? "Could not save the note."); return; }
    onChange(items.map((n) => (n.id === id ? { ...n, text } : n))); setEditing(null); setErr("");
  }
  async function remove(id: string) {
    const r = await apiSend("DELETE", path(id));
    if (!r.ok) { setErr(r.message ?? "Could not delete the note."); return; }
    onChange(items.filter((n) => n.id !== id)); setConfirming(null); setErr("");
  }
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((n) => (
          <li key={n.id} className={`flex flex-wrap items-center gap-2 ${paper ? "hand text-2xl" : "text-sm text-text-primary"}`}>
            {editing === n.id ? (
              <>
                <label className="sr-only" htmlFor={`note-edit-${n.id}`}>Edit note</label>
                <input id={`note-edit-${n.id}`} type="text" maxLength={280} value={draft} autoFocus onChange={(e) => { setDraft(e.target.value); setErr(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void save(n.id); } if (e.key === "Escape") { setEditing(null); setErr(""); } }}
                  className={`min-h-11 min-w-0 flex-[1_1_200px] rounded-md border p-2 ${paper ? "hand border-[var(--ink-soft)] bg-[var(--card)] text-[1.375rem] text-[var(--ink)]" : "border-neutral-4 bg-surface-0 text-text-primary"}`} />
                <button type="button" className={btn} onClick={() => void save(n.id)}>Save</button>
                <button type="button" className={btn} onClick={() => { setEditing(null); setErr(""); }}>Cancel</button>
              </>
            ) : confirming === n.id ? (
              <>
                <span className="flex-1">Delete this note?</span>
                <button type="button" className={btn} onClick={() => void remove(n.id)}>Delete</button>
                <button type="button" className={btn} autoFocus onClick={() => setConfirming(null)}>Keep it</button>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-[1_1_160px]"><PencilIcon className="mr-2 inline align-[-2px]" size={paper ? 18 : 16} />{n.text}</span>
                <button type="button" className={btn} aria-label={`Edit note: ${n.text.slice(0, 40)}`} onClick={() => { setEditing(n.id); setDraft(n.text); setConfirming(null); setErr(""); }}>Edit</button>
                <button type="button" className={btn} aria-label={`Delete note: ${n.text.slice(0, 40)}`} onClick={() => { setConfirming(n.id); setEditing(null); setErr(""); }}>Delete</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <p role="alert" className={`m-0 text-sm font-semibold ${paper ? "note-red" : "text-error-text"}`}>{err}</p>
    </>
  );
}
