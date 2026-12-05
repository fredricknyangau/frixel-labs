import type { QuestionFeedbackData } from "./types";

/** Inline HTML here is inline-Markdown rendered at publish time with html:false (ADR-0013). */
export const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

type Opt = { id: string; labelHtml: string };

/**
 * One question's feedback (docs 03 §4, §10). Presentational: used by the real quiz AND by the
 * public "Feedback that teaches" preview, so both always look the same.
 * Not yet  -> the misconception behind the chosen option, a hint, the section to re-read. No answer.
 * Revealed -> also the expected answer and the explanation.
 */
export function QuestionFeedback({ index, promptHtml, options, fb, sectionLabel }: { index: number; promptHtml: string; options: Opt[]; fb: QuestionFeedbackData; sectionLabel?: string }) {
  const label = (id: string) => options.find((o) => o.id === id)?.labelHtml ?? "";
  const wrongFeedback = fb.optionFeedback.filter((f) => fb.selectedOptionIds.includes(f.optionId));
  return (
    <li className="rounded-lg border border-[var(--page-field-border,var(--color-border))] bg-[var(--page-field,rgb(0_0_0/0.3))] p-4">
      <p className="font-medium"><span className="font-mono">{index}.</span> <Html html={promptHtml} /></p>
      <p className={`mt-2 inline-flex items-center gap-2 text-sm font-semibold ${fb.correct ? "text-[var(--page-text,var(--color-success))]" : "text-[var(--page-error,var(--color-warning))]"}`}>
        <svg aria-hidden viewBox="0 0 16 16" className="size-4">{fb.correct ? <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}</svg>
        {fb.correct ? "Correct" : "Not yet"}
      </p>
      <p className="mt-1 text-sm">Your answer: {fb.selectedOptionIds.map((id) => <span key={id} className="mr-2 rounded border border-[var(--page-field-border,var(--color-border))] bg-[var(--page-bg,var(--color-surface-2))] px-1.5 py-0.5"><Html html={label(id)} /></span>)}</p>
      {!fb.correct && wrongFeedback.map((f) => (
        <p key={f.optionId} className="mt-2 border-l-2 border-[var(--page-error,var(--color-warning))] pl-3 text-sm"><span className="font-medium">Why that does not hold: </span><span className="text-[var(--page-text-2,var(--color-text-secondary))]"><Html html={f.html} /></span></p>
      ))}
      {!fb.correct && fb.hintHtml && (
        <p className="mt-2 border-l-2 border-[var(--page-text,var(--color-accent))] pl-3 text-sm"><span className="font-medium">Hint: </span><span className="text-[var(--page-text-2,var(--color-text-secondary))]"><Html html={fb.hintHtml} /></span></p>
      )}
      {!fb.correct && fb.correctOptionIds && (
        <p className="mt-2 text-sm"><span className="font-medium">Expected: </span>{fb.correctOptionIds.map((id) => <span key={id} className="mr-2 rounded border border-[var(--page-field-border,var(--color-border))] bg-[var(--page-bg,var(--color-surface-2))] px-1.5 py-0.5"><Html html={label(id)} /></span>)}</p>
      )}
      {fb.explanationHtml && <p className="mt-2 text-sm text-[var(--page-text-2,var(--color-text-secondary))]"><Html html={fb.explanationHtml} /></p>}
      <p className="mt-2 text-sm"><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`#${fb.sectionRef}`}>Re-read: {sectionLabel ?? "the supporting section"}</a></p>
    </li>
  );
}
