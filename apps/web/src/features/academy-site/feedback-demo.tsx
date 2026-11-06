"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuestionFeedback } from "@/features/learn/feedback-card";
import type { QuestionFeedbackData } from "@/features/learn/types";
import { PILOT } from "./content";

const q = PILOT.question;
const correctIds: string[] = q.options.filter((o) => "correct" in o).map((o) => o.id);

/** Builds the same feedback shape the API returns. Nothing is sent anywhere. */
export function feedbackFor(selected: string, reveal: boolean): QuestionFeedbackData {
  const ok = correctIds.includes(selected);
  const opt = q.options.find((o) => o.id === selected);
  return {
    questionId: "demo", correct: ok, selectedOptionIds: [selected], sectionRef: q.sectionRef, outcomeRefs: [2],
    hintHtml: q.hintHtml,
    optionFeedback: !ok && opt && "why" in opt ? [{ optionId: selected, html: opt.why }] : [],
    ...(ok || reveal ? { correctOptionIds: correctIds, explanationHtml: q.explanationHtml } : {}),
  };
}

/** A sample interaction with a REAL pilot question: hint, then misconception, then the explanation. */
export function FeedbackDemo() {
  const [choice, setChoice] = useState("");
  const [tries, setTries] = useState(0);
  const [shown, setShown] = useState<string | null>(null);
  const [force, setForce] = useState(false);
  const submitted = shown !== null;
  const fb = submitted ? feedbackFor(shown, force || tries >= 2) : null;
  const solved = fb?.correct;

  return (
    <div>
      {!submitted ? (
        <form onSubmit={(e) => { e.preventDefault(); if (!choice) return; setShown(choice); setTries((t) => t + 1); }} noValidate>
          <fieldset className="rounded-lg border border-border bg-black/30 p-4">
            <legend className="px-1 font-medium">{q.promptHtml} <span className="text-xs font-normal text-text-secondary">(select one)</span></legend>
            <div className="mt-2 space-y-1">
              {q.options.map((o) => (
                <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface-2">
                  <input type="radio" name="demo" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} className="size-5 accent-[#C6F115]" />
                  <span dangerouslySetInnerHTML={{ __html: o.labelHtml }} />
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" size="lg" className="mt-4" disabled={!choice}>Submit answer</Button>
        </form>
      ) : (
        <div>
          <p role="status" aria-live="polite" className="text-lg font-medium">{solved ? "Correct" : tries >= 2 || force ? "Not yet. Here is the answer." : "Not yet"}</p>
          <ol className="mt-3"><QuestionFeedback index={1} promptHtml={q.promptHtml} options={q.options.map((o) => ({ id: o.id, labelHtml: o.labelHtml }))} fb={fb!} sectionLabel={q.sectionLabel} /></ol>
          <div className="mt-4 flex flex-wrap gap-3">
            {!solved && <Button type="button" size="lg" onClick={() => { setShown(null); setChoice(""); }}>Try again</Button>}
            {!solved && !(force || tries >= 2) && <Button type="button" variant="secondary" size="lg" onClick={() => setForce(true)}>Show the answer</Button>}
            {solved && <Button type="button" variant="secondary" size="lg" onClick={() => { setShown(null); setChoice(""); setTries(0); setForce(false); }}>Start over</Button>}
          </div>
        </div>
      )}
      <p className="mt-3 text-sm text-text-secondary">A sample interaction on a question from the pilot course (draft). Nothing is saved or sent. In the real quiz the server decides what is revealed.</p>
    </div>
  );
}
