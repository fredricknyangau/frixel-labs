"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import { Html, QuestionFeedback } from "../feedback-card";
import type { AssessmentPayload, AttemptView } from "../types";

/** Deterministic shuffle (seeded per lesson version + question), so server and client render the same order. Scoring never depends on order. */
function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/**
 * Formative quiz (docs 03). Each submission carries a client-generated UUID (the idempotency key).
 * The score and what may be revealed are decided ONLY by the server: after a first wrong attempt the
 * response has the misconception, a hint and a section link, but not the answer. The answer opens after
 * a second attempt, or when the learner presses "Show the answer" (recorded on the attempt).
 */
export function Assessment({ courseSlug, lessonSlug, data, history, toc }: { courseSlug: string; lessonSlug: string; data: AssessmentPayload; history: AttemptView[]; toc: { id: string; text: string }[] }) {
  const router = useRouter();
  const base = `/learn/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}/assessment/attempts`;
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<AttemptView | null>(null);
  const [attempts, setAttempts] = useState<AttemptView[]>(history);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attemptId = useRef<string>(crypto.randomUUID());
  const [order] = useState(() => data.questions.map((q) => ({ ...q, options: data.shuffleOptions ? shuffled(q.options, `${data.lessonVersionId}:${q.id}`) : q.options })));
  const questionById = new Map(order.map((q) => [q.id, q]));
  const sectionText = new Map(toc.map((t) => [t.id, t.text]));
  const exhausted = data.attemptsAllowed !== null && attempts.length >= data.attemptsAllowed;
  const everPassed = attempts.some((a) => a.passed);

  function set(qid: string, optionId: string, multi: boolean, checked: boolean) {
    setAnswers((a) => {
      const cur = a[qid] ?? [];
      return { ...a, [qid]: multi ? (checked ? [...cur, optionId] : cur.filter((x) => x !== optionId)) : [optionId] };
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing = order.filter((q) => (answers[q.id]?.length ?? 0) === 0);
    if (missing.length) { setError(`Please answer every question. Unanswered: ${missing.map((q) => q.position).join(", ")}.`); return; }
    setBusy(true); setError("");
    const r = await apiSend<{ attempt: AttemptView }>("POST", base, { id: attemptId.current, lessonVersionId: data.lessonVersionId, answers });
    setBusy(false);
    if (!r.ok) { setError(r.code === "conflict" ? (r.message ?? "No attempts remaining.") : (r.message ?? "Could not submit. Your answers are kept; try again.")); return; }
    setResult(r.data.attempt);
    setAttempts((prev) => (prev.some((p) => p.id === r.data.attempt.id) ? prev : [r.data.attempt, ...prev]));
    router.refresh();
  }

  async function showAnswer() {
    if (!result) return;
    setBusy(true); setError("");
    const r = await apiSend<{ attempt: AttemptView }>("POST", `${base}/${result.id}/reveal`);
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Could not show the answer. Try again."); return; }
    setResult(r.data.attempt);
    setAttempts((prev) => prev.map((p) => (p.id === r.data.attempt.id ? r.data.attempt : p)));
  }

  function retry() {
    attemptId.current = crypto.randomUUID(); // a NEW attempt gets a NEW key
    setAnswers({}); setResult(null);
  }

  const first = attempts.length ? attempts[attempts.length - 1]! : null;
  const latest = attempts[0] ?? null;

  return (
    <section id="quiz" aria-labelledby="quiz-h" className="nb-panel nb-grid scroll-mt-32 p-4 sm:p-6">
      <h2 id="quiz-h" className="text-h3 font-medium">Check your understanding</h2>
      <p className="mt-2 text-sm text-text-secondary">
        {data.questions.length} questions. Pass mark {data.passMarkPercent}%. {data.attemptsAllowed === null ? "Unlimited attempts." : `Attempts used: ${attempts.length} of ${data.attemptsAllowed}.`} There is no timer, and every attempt is kept.
      </p>

      {result ? (
        <div className="mt-5">
          <div role="status" aria-live="polite">
            <p className="text-lg font-medium">{result.passed ? "Passed" : "Not yet"}: {result.score} of {result.maxScore} ({result.percent}%)</p>
            {!result.passed && !result.revealed && <p className="mt-1 text-sm text-text-secondary">The answers stay hidden for now so you can think it through. Use the hints and re-read the linked sections, then try again. They also open after your second attempt, or when you choose to see them.</p>}
          </div>
          <ol className="mt-4 space-y-4">
            {result.questions.map((fb, i) => {
              const q = questionById.get(fb.questionId)!;
              return <QuestionFeedback key={fb.questionId} index={i + 1} promptHtml={q.promptHtml} options={q.options} fb={fb} sectionLabel={sectionText.get(fb.sectionRef)} />;
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-3">
            {!exhausted && !result.passed && <Button type="button" size="lg" onClick={retry}>Try again</Button>}
            {result.canReveal && <Button type="button" variant="secondary" size="lg" onClick={showAnswer} disabled={busy}>Show the answer</Button>}
            {result.passed && !exhausted && <Button type="button" variant="secondary" size="md" onClick={retry}>Retake for practice</Button>}
          </div>
          <p className="mt-3 text-sm text-text-secondary">{result.passed ? "Next: confirm your understanding in the checklist below." : "Your earlier attempts stay in your history."}</p>
          <div role="alert" aria-live="assertive">{error && <p className="mt-3 rounded-lg border border-danger/60 bg-danger/10 px-3 py-2 text-sm">{error}</p>}</div>
        </div>
      ) : exhausted ? (
        <p className="mt-4 text-sm" role="note">You have used all attempts for this quiz. Review the lesson and ask the Academy team if you need another attempt.</p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-6">
          {everPassed && <p className="text-sm text-success">You have already passed this quiz. You can retake it for practice.</p>}
          {order.map((q, qi) => {
            const multi = q.type === "multiple_select";
            return (
              <fieldset key={q.id} className="rounded-lg border border-border bg-black/30 p-4">
                <legend className="px-1 font-medium"><span className="font-mono">{qi + 1}.</span> <Html html={q.promptHtml} />
                  <span className="ml-2 text-xs font-normal text-text-secondary">{multi ? "(select all that apply)" : "(select one)"}</span>
                </legend>
                <div className="mt-2 space-y-1">
                  {q.options.map((o) => {
                    const id = `${q.id}-${o.id}`;
                    return (
                      <label key={o.id} htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface-2">
                        <input id={id} type={multi ? "checkbox" : "radio"} name={q.id} value={o.id} checked={(answers[q.id] ?? []).includes(o.id)}
                          onChange={(e) => set(q.id, o.id, multi, e.target.checked)} className="size-5 accent-[#C6F115]" />
                        <span><Html html={o.labelHtml} /></span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          <div role="alert" aria-live="assertive">{error && <p className="rounded-lg border border-danger/60 bg-danger/10 px-3 py-2 text-sm">{error}</p>}</div>
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>{busy ? "Checking…" : "Submit answers"}</Button>
        </form>
      )}

      {attempts.length > 0 && (
        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Attempt history ({attempts.length})</summary>
          {first && latest && attempts.length > 1 && (
            <p className="mt-1 text-sm">First attempt: <span className="font-mono">{first.percent}%</span> · Latest: <span className="font-mono">{latest.percent}%</span></p>
          )}
          <ol className="mt-2 space-y-1 text-sm">
            {attempts.map((a) => (
              <li key={a.id}>Attempt {a.number}: {a.score}/{a.maxScore} ({a.percent}%), {a.passed ? "passed" : "not passed"}, <time dateTime={a.createdAt}>{new Date(a.createdAt).toLocaleString()}</time></li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
