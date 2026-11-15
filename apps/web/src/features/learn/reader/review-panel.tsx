"use client";
import Link from "next/link";
import { useState } from "react";
import { PencilIcon } from "@/components/ui/icons";
import { Button, buttonClass } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import { routes } from "@/lib/routes";

/**
 * Review mode of the merged lesson page, on the last page of a completed lesson: where the lesson stands, "Study again" (a new
 * session on this lesson), the learner's own notes (read and add), and the way on. The quiz above it can be retaken at any time;
 * retaking never un-completes the lesson.
 */
export function ReviewPanel({ courseSlug, lessonSlug, lessonId, initialNotes, next, previous, nextStepHtml }: {
  courseSlug: string; lessonSlug: string; lessonId: string; initialNotes: { id: string; text: string }[]; nextStepHtml: string;
  next: { slug: string; title: string; locked: boolean } | null; previous: { slug: string; title: string } | null;
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  async function add() {
    const text = draft.trim(); if (!text) { setErr("Write a note first."); return; }
    const r = await apiSend<{ id: string; text: string }>("POST", `/academy/me/lessons/${lessonId}/notes`, { text });
    if (r.ok) { setNotes((n) => [...n, r.data]); setDraft(""); setErr(""); } else setErr(r.message ?? "Could not save the note.");
  }
  return (
    <section aria-labelledby="review-h" data-testid="review-mode" className="flex flex-col gap-4">
      <h2 id="review-h" className="hand m-0 text-[1.75rem] font-bold">You completed this lesson</h2>
      {/* Safe to inject: produced at publish time with markdown-it html:false (ADR-0013). */}
      {nextStepHtml && <div className="lesson-prose text-sm text-[var(--page-text-2)]" dangerouslySetInnerHTML={{ __html: nextStepHtml }} />}
      {!next && <p className="m-0 text-sm text-[var(--page-text-2)]">This is the last lesson of the course.</p>}
      <div className="flex flex-wrap gap-3">
        <Link href={routes.lessonAgainHref(courseSlug, lessonSlug)} className={`${buttonClass({ shape: "md", size: "lg" })} no-underline`}>Study again</Link>
        {next && !next.locked && <Link href={routes.lessonHref(courseSlug, next.slug)} className={`${buttonClass({ shape: "md", size: "lg", variant: "outline", surface: "paper" })} no-underline`}>Next: {next.title}</Link>}
        {previous && <Link href={routes.lessonHref(courseSlug, previous.slug)} className={`${buttonClass({ shape: "md", size: "lg", variant: "outline", surface: "paper" })} no-underline`}>Previous: {previous.title}</Link>}
        <Link href={routes.courseHref(courseSlug)} className={`${buttonClass({ shape: "md", size: "lg", variant: "outline", surface: "paper" })} no-underline`}>Course roadmap</Link>
      </div>
      <div>
        <h3 className="hand m-0 text-2xl font-bold">My notes</h3>
        {notes.length === 0 && <p className="text-sm text-[var(--page-text-2)]">No notes yet.</p>}
        <ul className="m-0 list-none p-0">{notes.map((n) => <li key={n.id} className="hand text-2xl"><PencilIcon className="mr-2 inline align-[-2px]" size={18} />{n.text}</li>)}</ul>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="flex flex-[1_1_260px] flex-col gap-1 text-[0.8125rem] text-[var(--ink-soft)]">Add a note
            <input type="text" maxLength={280} value={draft} onChange={(e) => { setDraft(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} className="hand min-h-11 rounded-md border border-[var(--ink-soft)] bg-[var(--card)] p-2.5 text-[1.375rem] text-[var(--ink)]" />
          </label>
          <Button shape="md" type="button" variant="outline" surface="paper" onClick={add}>Save note</Button>
        </div>
        <p role="alert" className="m-0 text-sm font-semibold note-red">{err}</p>
      </div>
    </section>
  );
}
