"use client";
import Link from "next/link";
import { useState } from "react";
import { Paper, Eyebrow, HandTitle } from "./paper";
import { apiSend } from "./study-api";
import type { ReviewItem } from "./types";

type Result = { correct: boolean; correctOptionIds: string[]; explanationHtml: string; box: number; dueAt: string };
const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />; // inline Markdown rendered at publish time, html:false

/** Review (G5): due questions as quick retrieval cards. Scoring is on the server. */
export function ReviewBoard({ items, total, upcoming }: { items: ReviewItem[]; total: number; upcoming: number }) {
  const [i, setI] = useState(0); const [picked, setPicked] = useState<string[]>([]); const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const item = items[i];
  async function check() {
    if (!item || picked.length === 0) return;
    setBusy(true); setError("");
    const r = await apiSend<Result>("POST", `/academy/me/review/${item.id}/result`, { optionIds: picked });
    setBusy(false);
    if (r.ok) setRes(r.data); else setError(r.message ?? "Could not check. Try again.");
  }
  const multi = item?.question.type === "multiple_select";
  return (
    <Paper aria-labelledby="r-h" className="mx-auto max-w-3xl">
      <Eyebrow>REVIEW · {total} DUE{upcoming ? ` · ${upcoming} LATER` : ""}</Eyebrow>
      <HandTitle id="r-h">Quick recall</HandTitle>
      {!item ? <p className="ink-body">Nothing is due for review. Questions you miss on a first attempt will appear here after a day, then 3, 7, 14 and 30 days.</p> : (
        <>
          <p className="mb-2 text-sm" style={{ color: "var(--ink-soft)" }}>Card {i + 1} of {items.length} · from <Link className="underline" href={`/learn/courses/${item.lesson.courseSlug}/${item.lesson.slug}`}>{item.lesson.title}</Link></p>
          <fieldset><legend className="ink-body font-bold"><Html html={item.question.promptHtml} /></legend>
            <div className="mt-3 flex max-w-xl flex-col gap-2">
              {item.question.options.map((o) => {
                const on = picked.includes(o.id); const right = res?.correctOptionIds.includes(o.id);
                return <button key={o.id} type="button" aria-pressed={on} disabled={!!res} onClick={() => setPicked((p) => (multi ? (on ? p.filter((x) => x !== o.id) : [...p, o.id]) : [o.id]))}
                  className="min-h-12 rounded-xl border-2 px-4 py-2 text-left text-[0.9375rem]" style={{ borderColor: right ? "#C6F115" : on ? "var(--ink)" : "var(--ink-soft)", background: right ? "#C6F115" : on ? "var(--ink)" : "transparent", color: right ? "#0A0A0A" : on ? "var(--paper)" : "var(--ink)" }}><Html html={o.labelHtml} /></button>;
              })}
            </div></fieldset>
          <div role="status" aria-live="polite">
            {res && <div className="mt-4"><p className="hand text-3xl font-bold">{res.correct ? <span className="hl">Got it.</span> : "Not yet."}</p><p className="ink-body"><Html html={res.explanationHtml} /></p><p className="mt-1 text-sm" style={{ color: "var(--ink-soft)" }}>Next review: {new Date(res.dueAt).toLocaleDateString()}</p></div>}
            {error && <p className="mt-3 font-semibold note-red">{error}</p>}
          </div>
          <div className="mt-4 flex gap-3">
            {!res ? <button className="btn-pill btn-lime" disabled={busy || picked.length === 0} onClick={check}>Check answer</button>
              : i + 1 < items.length ? <button className="btn-pill btn-lime" onClick={() => { setI(i + 1); setPicked([]); setRes(null); }}>Next card →</button> : <Link className="btn-pill btn-lime" href="/learn">Done · back to dashboard</Link>}
          </div>
        </>
      )}
    </Paper>
  );
}
