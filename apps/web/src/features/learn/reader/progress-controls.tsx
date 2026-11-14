"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/notebook";
import { apiSend } from "@/lib/client-api";
import type { ProgressView } from "../types";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/ui/icons";

type Nav = { slug: string; title: string; state: string } | null;

/**
 * "Finish this lesson": one ordered checklist (docs 02 §6): Read -> Quiz passed -> Confirm understanding -> Next lesson.
 * Reports "viewed" once when the lesson is shown. The SERVER decides whether the confirmation completes the lesson
 * (a quiz, if present, must also be passed); this component only displays the result.
 */
export function FinishChecklist({ courseSlug, lessonSlug, initialStatus, hasAssessment, quizPassed, next, previous, nextStepHtml }: {
  courseSlug: string; lessonSlug: string; initialStatus: string; hasAssessment: boolean; quizPassed: boolean; next: Nav; previous: Nav; nextStepHtml: string;
}) {
  const router = useRouter();
  const base = `/learn/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}/progress`;
  const [view, setView] = useState<ProgressView | null>(initialStatus === "completed" ? { status: "completed", viewed: true, understood: true, completed: true, hasAssessment } : null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    apiSend<ProgressView>("POST", base, { action: "viewed" }).then((r) => { if (r.ok) setView(r.data); });
  }, [base]);

  async function understood() {
    setBusy(true); setMessage("");
    const r = await apiSend<ProgressView>("POST", base, { action: "understood" });
    setBusy(false);
    if (!r.ok) return setMessage(r.message ?? "Could not save your progress. Try again.");
    setView(r.data);
    setMessage(r.data.completed ? "Lesson completed. Nice work." : hasAssessment ? "Saved. Pass the quiz above to complete this lesson." : "Saved.");
    router.refresh();
  }

  const read = !!view?.viewed;
  const passed = hasAssessment ? quizPassed : true;
  const confirmed = !!view?.understood || !!view?.completed;
  const completed = !!view?.completed;
  const items = [
    { key: "read", label: "Read the lesson", done: read, detail: read ? "Done." : "Opens as you read." },
    ...(hasAssessment ? [{ key: "quiz", label: "Pass the quiz", done: passed, detail: passed ? "Passed." : "Not passed yet. See the quiz above." }] : []),
    { key: "confirm", label: "Confirm you understand", done: confirmed, detail: confirmed ? "Confirmed." : "Press the button when you could explain it to someone else." },
    { key: "next", label: "Go to the next lesson", done: false, detail: "" },
  ];
  const doneCount = items.filter((i) => i.key !== "next" && i.done).length;
  const total = items.length - 1;

  const nextBlock = !next ? <p className="text-sm text-text-secondary">This is the last lesson of the course.</p>
    : completed || next.state !== "locked"
      ? <Link className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-canvas" href={`/learn/courses/${courseSlug}/${next.slug}`}>{next.title} <ArrowRightIcon className="ml-1.5" /></Link>
      : <p className="text-sm text-text-secondary"><span className="font-medium text-warning">Locked.</span> {next.title} opens when this lesson is complete: read it, {hasAssessment ? "pass the quiz, " : ""}and confirm you understand.</p>;

  return (
    <section id="finish" aria-labelledby="finish-h" className="nb-panel nb-ruled scroll-mt-40 p-4 pl-12 sm:p-6 sm:pl-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="finish-h" className="text-h3 font-medium">Finish this lesson</h2>
        <ProgressRing value={doneCount} max={total} label={completed ? "Lesson completed" : `${doneCount} of ${total} done`} size={40} />
      </div>
      <ol className="mt-4 space-y-3">
        {items.map((it, i) => (
          <li key={it.key} className="flex gap-3">
            <span aria-hidden className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs ${it.done ? "border-success bg-success/15 text-success" : "border-border text-text-secondary"}`}>{it.done ? <CheckIcon size={12} /> : i + 1}</span>
            <div className="min-w-0">
              <p className="font-medium">{it.label}{it.key !== "next" && <span className="ml-2 text-sm font-normal text-text-secondary">{it.done ? "(done)" : "(to do)"}</span>}</p>
              {it.key === "confirm" && !completed && (
                <>
                  <p className="text-sm text-text-secondary">{it.detail}</p>
                  <Button type="button" size="lg" className="mt-2 w-full sm:w-auto" onClick={understood} disabled={busy || !read || confirmed}>{confirmed ? "Understanding confirmed" : "Confirm understanding"}</Button>
                </>
              )}
              {it.key === "next" && <div className="mt-1">{nextBlock}</div>}
              {it.key !== "confirm" && it.key !== "next" && <p className="text-sm text-text-secondary">{it.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm">{message}</p>
      <div className="lesson-prose mt-2 text-sm text-text-secondary" dangerouslySetInnerHTML={{ __html: nextStepHtml }} />
      <div className="mt-3 flex flex-wrap gap-3">
        {previous && <Link className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm" href={`/learn/courses/${courseSlug}/${previous.slug}`}><ArrowLeftIcon className="mr-1.5" />{previous.title}</Link>}
        <Link className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm" href={`/learn/courses/${courseSlug}`}>Course roadmap</Link>
      </div>
    </section>
  );
}
