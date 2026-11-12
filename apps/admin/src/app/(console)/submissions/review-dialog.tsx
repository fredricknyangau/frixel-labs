"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { Alert, Button } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import type { Submission } from "@/lib/types";

/** Review one submission: a 1-4 score per rubric dimension (leave blank to skip), a decision and actionable feedback. */
export function ReviewDialog({ submission, rubric }: { submission: Submission; rubric: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const scores: Record<string, number> = {};
    for (const dimension of rubric) {
      const value = String(form.get(`score-${dimension}`) ?? "");
      if (value) scores[dimension] = Number(value);
    }
    setBusy(true);
    setError(null);
    const res = await apiSend("POST", `/admin/submissions/${submission.id}/review`, {
      decision: form.get("decision"),
      scores,
      feedback: String(form.get("feedback") ?? "").trim(),
    });
    setBusy(false);
    if (!res.ok) return setError(extractProblem(res));
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label={`Review stage ${submission.stage} from ${submission.learner.displayName}`}>Review</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Review: ${submission.learner.displayName}, stage ${submission.stage} (${submission.stageKey})`}>
        <div className="space-y-2 text-sm">
          <p className="text-text-secondary">{submission.projectTitle} · version {submission.version}</p>
          <ul className="space-y-1">{submission.links.map((l) => <li key={l} className="break-all"><a className="text-info underline" href={l} target="_blank" rel="noreferrer noopener">{l}</a></li>)}</ul>
          <p className="whitespace-pre-wrap rounded border border-border bg-surface-2 p-3">{submission.message}</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Rubric scores (1 = beginning, 4 = strong)</legend>
            {rubric.map((dimension) => (
              <div key={dimension} className="flex items-center justify-between gap-3">
                <label htmlFor={`score-${dimension}`} className="text-sm">{dimension.replace(/_/g, " ")}</label>
                <select id={`score-${dimension}`} name={`score-${dimension}`} defaultValue="" className="min-h-10 rounded-md border border-border bg-surface-2 px-2">
                  <option value="">not scored</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            ))}
          </fieldset>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Decision</legend>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="decision" value="accepted" required className="size-5 accent-[var(--color-accent)]" /> Accept</label>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="decision" value="revision_requested" className="size-5 accent-[var(--color-accent)]" /> Request a revision</label>
          </fieldset>
          <div className="space-y-1.5">
            <label htmlFor="feedback" className="block text-sm font-medium">Feedback for the learner</label>
            <textarea id="feedback" name="feedback" required rows={4} maxLength={4000} aria-describedby="feedback-hint" className="block w-full rounded-md border border-border bg-surface-2 px-3 py-2" />
            <p id="feedback-hint" className="text-sm text-text-secondary">Be specific and actionable. The learner sees this and it is recorded in the audit log.</p>
          </div>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Save review"}</Button>
        </form>
      </Modal>
    </>
  );
}

function extractProblem(res: { status: number; message?: string }): string {
  if (res.status === 409) return "This submission was already reviewed, or a newer version replaced it. Refresh the page.";
  return res.message ?? "That did not work.";
}
