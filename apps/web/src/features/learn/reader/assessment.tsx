"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import type { AssessmentPayload, AttemptView } from "../types";

/** Inline HTML here is inline-Markdown rendered at publish time with html:false (ADR-0013). */
const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/**
 * Formative quiz (docs 03). Each submission carries a client-generated UUID
 * (the idempotency key). The id is kept until the server answers, so a
 * network retry can never create a second attempt. No timers, no paste
 * blocking. The score is computed ONLY by the server.
 */
export function Assessment({ courseSlug, lessonSlug, data, history }: { courseSlug: string; lessonSlug: string; data: AssessmentPayload; history: AttemptView[] }) {
  const router = useRouter();
  const base = `/learn/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}/assessment/attempts`;
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<AttemptView | null>(null);
  const [attempts, setAttempts] = useState<AttemptView[]>(history);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attemptId = useRef<string>(crypto.randomUUID());
  const [order] = useState(() => data.questions.map((q) => ({ ...q, options: data.shuffleOptions ? shuffled(q.options) : q.options })));
  const questionById = new Map(order.map((q) => [q.id, q]));
  const exhausted = data.attemptsAllowed !== null && attempts.length >= data.attemptsAllowed;

  function set(qid: string, optionId: string, multi: boolean, checked: boolean) {
    setAnswers((a) => {
      const cur = a[qid] ?? [];
      return { ...a, [qid]: multi ? (checked ? [...cur, optionId] : cur.filter((x) => x !== optionId)) : [optionId] };
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing = order.filter((q) => (answers[q.id]?.length ?? 0) === 0);
    if (missing.length) {
      setError(`Please answer every question. Unanswered: ${missing.map((q) => q.position).join(", ")}.`);
      return;
    }
    setBusy(true);
    setError("");
    const r = await apiSend<{ attempt: AttemptView }>("POST", base, { id: attemptId.current, lessonVersionId: data.lessonVersionId, answers });
    setBusy(false);
    if (!r.ok) {
      setError(r.code === "conflict" ? (r.message ?? "No attempts remaining.") : (r.message ?? "Could not submit. Your answers are kept; try again."));
      return; // same attemptId is reused for the retry => idempotent
    }
    setResult(r.data.attempt);
    setAttempts((prev) => (prev.some((p) => p.id === r.data.attempt.id) ? prev : [r.data.attempt, ...prev]));
    router.refresh();
  }

  function retry() {
    attemptId.current = crypto.randomUUID(); // a NEW attempt gets a NEW key
    setAnswers({});
    setResult(null);
  }

  return (
    <section aria-labelledby="quiz-h" className="rounded-lg border border-border bg-surface-1 p-4 sm:p-6">
      <h2 id="quiz-h" className="text-h3 font-medium">Check your understanding</h2>
      <p className="mt-2 text-sm text-text-secondary">
        {data.questions.length} questions. Pass mark {data.passMarkPercent}%. {data.attemptsAllowed === null ? "Unlimited attempts." : `Attempts used: ${attempts.length} of ${data.attemptsAllowed}.`} This is for learning: there is no timer, and your earlier attempts are kept.
      </p>

      {result ? (
        <div className="mt-5" aria-live="polite">
          <p role="status" className="text-lg font-medium">{result.passed ? "Passed" : "Not passed yet"}: {result.score} of {result.maxScore} ({result.percent}%)</p>
          <ol className="mt-4 space-y-5">
            {result.questions.map((fb, i) => {
              const q = questionById.get(fb.questionId)!;
              const label = (id: string) => q.options.find((o) => o.id === id);
              return (
                <li key={fb.questionId} className="rounded-lg border border-border p-4">
                  <p className="font-medium"><span className="font-mono">{i + 1}.</span> <Html html={q.promptHtml} /></p>
                  <p className={`mt-2 text-sm font-semibold ${fb.correct ? "text-success" : "text-danger"}`}>{fb.correct ? "✓ Correct" : "✗ Not correct"}</p>
                  <p className="mt-1 text-sm">Your answer: {fb.selectedOptionIds.map((id) => <span key={id} className="mr-2"><Html html={label(id)?.labelHtml ?? ""} /></span>)}</p>
                  {!fb.correct && <p className="text-sm">Expected: {fb.correctOptionIds.map((id) => <span key={id} className="mr-2"><Html html={label(id)?.labelHtml ?? ""} /></span>)}</p>}
                  <p className="mt-2 text-sm text-text-secondary"><Html html={fb.explanationHtml} /></p>
                  <p className="mt-2 text-sm"><a className="underline" href={`#${fb.sectionRef}`}>Review the supporting section</a></p>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-sm">
            {result.passed ? "Next: confirm the lesson as understood above to complete it, then continue." : "Next: review the sections linked above, then try again. Your previous attempt stays in your history."}
          </p>
          {!exhausted && !result.passed && <Button type="button" size="lg" className="mt-3" onClick={retry}>Try again</Button>}
          {result.passed && !exhausted && <Button type="button" variant="secondary" size="md" className="mt-3" onClick={retry}>Retake for practice</Button>}
        </div>
      ) : exhausted ? (
        <p className="mt-4 text-sm" role="note">You have used all attempts for this quiz. Review the lesson and ask the Academy team if you need another attempt.</p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-6">
          {order.map((q, qi) => {
            const multi = q.type === "multiple_select";
            return (
              <fieldset key={q.id} className="rounded-lg border border-border p-4">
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
          <ol className="mt-2 space-y-1 text-sm">
            {attempts.map((a, i) => (
              <li key={a.id}>Attempt {attempts.length - i}: {a.score}/{a.maxScore} ({a.percent}%), {a.passed ? "passed" : "not passed"}, <time dateTime={a.createdAt}>{new Date(a.createdAt).toLocaleString()}</time></li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
