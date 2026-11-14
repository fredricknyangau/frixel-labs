"use client";
import { useState } from "react";
import { apiSend } from "@/lib/client-api";
import type { ReviewItem } from "@/features/study/types";
import { CheckIcon, CrossIcon } from "@/components/ui/icons";

type Resp = { correct: boolean; correctOptionIds?: string[]; explanationHtml?: string; hintHtml?: string | null; whyHtml?: string[]; canRetry?: boolean };
const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />; // inline Markdown rendered at publish time with html:false

/**
 * "Due for review" (Dashboard board). Hint-first: the FIRST answer is scored on the server and moves the Leitner box;
 * a wrong answer gets the hint (never the answer), then the learner can try again (no schedule change) or ask to see it.
 */
export function ReviewCard({ items, total }: { items: ReviewItem[]; total: number }) {
  const [phase, setPhase] = useState<"idle" | "active" | "done">("idle");
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [resp, setResp] = useState<Resp | null>(null);
  const [first, setFirst] = useState<boolean[]>([]);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const item = items[i];
  const minutes = Math.max(1, Math.round(items.length * 1.5));

  async function pick(optionId: string) {
    if (!item || busy || resp?.correct || resp?.correctOptionIds) return;
    setPicked(optionId); setBusy(true); setError("");
    const body = { optionIds: [optionId] };
    const r = tries === 0 ? await apiSend<Resp>("POST", `/academy/me/review/${item.id}/result`, body) : await apiSend<Resp>("POST", `/academy/me/review/${item.id}/retry`, body);
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Could not check that. Try again."); return; }
    if (tries === 0) setFirst((f) => [...f, r.data.correct]);
    setTries((t) => t + 1);
    setResp(r.data);
  }
  async function show() {
    if (!item) return;
    setBusy(true);
    const r = await apiSend<Resp>("POST", `/academy/me/review/${item.id}/retry`, { optionIds: picked ? [picked] : [], showAnswer: true });
    setBusy(false);
    if (r.ok) setResp(r.data); else setError(r.message ?? "Could not show the answer.");
  }
  function next() {
    if (i + 1 < items.length) { setI(i + 1); setPicked(null); setResp(null); setTries(0); } else setPhase("done");
  }

  const btn = "min-h-11 rounded-md px-[18px] py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const revealed = !!resp?.correctOptionIds;
  return (
    <section id="review" aria-labelledby="review-h" className="flex scroll-mt-4 flex-col gap-4 rounded-xl border border-border p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="review-h" className="text-lg font-semibold">Due for review</h2>
        <span className="font-mono text-xs text-fx-subtle">{phase === "done" || total === 0 ? "NOTHING DUE" : `${total} DUE TODAY`}</span>
      </div>
      <p className="text-sm leading-relaxed text-fx-muted">Questions you missed come back a few days later. Answer them again before they fade.</p>

      {total === 0 && phase !== "done" && <p className="text-sm text-fx-muted">Nothing is due. Questions you miss on a first attempt will appear here after a day, then after 3, 7, 14 and 30 days.</p>}

      {total > 0 && phase === "idle" && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setPhase("active")} className={`${btn} border border-neutral-4 hover:border-text-secondary`}>Review {items.length} question{items.length === 1 ? "" : "s"} · about {minutes} min</button>
          {items[0] && <span className="text-[0.8125rem] text-fx-subtle">From {[...new Set(items.map((x) => x.lesson.title))].slice(0, 2).join(" and ")}</span>}
        </div>
      )}

      {phase === "active" && item && (
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 text-[0.9375rem] font-semibold leading-normal">
            <span className="block font-mono text-[0.6875rem] font-medium uppercase text-fx-subtle">From {item.lesson.title} · {i + 1} of {items.length}</span>
            <Html html={item.question.promptHtml} />
          </legend>
          {item.question.options.map((o, oi) => {
            const isPicked = picked === o.id;
            const isRight = revealed ? resp!.correctOptionIds!.includes(o.id) : isPicked && resp?.correct;
            const isWrong = isPicked && resp && !resp.correct && !revealed;
            return (
              <button key={o.id} type="button" aria-pressed={isPicked} disabled={busy} onClick={() => pick(o.id)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border-[1.5px] px-3.5 py-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isRight ? "border-accent bg-[#11160A]" : isWrong ? "border-[#F2A07B] bg-[#1A0F0A]" : "border-neutral-4 bg-black"}`}>
                <span><span aria-hidden="true">{String.fromCharCode(65 + oi)}. </span><Html html={o.labelHtml} /></span>
                <span className="inline-flex items-center gap-1 font-mono text-xs">{isRight ? <><CheckIcon />Correct</> : isWrong ? <><CrossIcon />Not this</> : null}</span>
              </button>
            );
          })}
          <div aria-live="polite" className="min-h-[22px] text-sm leading-normal text-[#E5E5E5]">
            {resp?.correct && <>Right. {resp.explanationHtml && <Html html={resp.explanationHtml} />}</>}
            {resp && !resp.correct && !revealed && <>{resp.hintHtml ? <>Hint: <Html html={resp.hintHtml} /></> : "Not this one."} Try again.{resp.whyHtml?.map((w, k) => <span key={k} className="block text-fx-muted"><Html html={w} /></span>)}</>}
            {revealed && !resp!.correct && <>The answer is marked above. {resp!.explanationHtml && <Html html={resp!.explanationHtml} />}</>}
            {error && <span role="alert" className="text-[#F2A07B]">{error}</span>}
          </div>
          <div className="flex flex-wrap gap-3">
            {resp && !resp.correct && !revealed && <button type="button" disabled={busy} onClick={show} className={`${btn} border border-neutral-4`}>Show the answer</button>}
            {(resp?.correct || revealed) && <button type="button" onClick={next} className={`${btn} bg-accent text-canvas`}>{i + 1 < items.length ? "Next question" : "Finish review"}</button>}
          </div>
        </fieldset>
      )}

      {phase === "done" && (
        <div role="status" className="flex flex-col gap-1">
          <span className="font-semibold">Review done: {first.filter(Boolean).length} of {first.length} right first time.</span>
          <span className="text-sm text-fx-muted">Right answers come back later, misses come back tomorrow.</span>
        </div>
      )}
    </section>
  );
}
