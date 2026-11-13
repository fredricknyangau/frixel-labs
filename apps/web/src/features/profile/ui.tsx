import type { ReactNode } from "react";

/** The learner app's one input, button and card styles for forms (the same classes the portfolio editor already used). */
export const input = "mt-1 block min-h-11 w-full rounded-lg border border-border bg-black px-3 text-base text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[invalid=true]:border-danger";
export const primaryBtn = "inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-canvas disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const secondaryBtn = "inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-text-primary hover:border-neutral-4 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const ghostBtn = "inline-flex min-h-11 items-center justify-center rounded-md px-3 text-sm font-medium text-text-secondary hover:text-text-primary disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** A profile section: the same card as every other learner page (rounded-xl border p-6), one heading scale. */
export function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} id={id} className="flex flex-col gap-5 rounded-xl border border-border p-5 medium:p-6">
      <div>
        <h2 id={`${id}-h`} className="text-lg font-semibold">{title}</h2>
        {intro && <p className="mt-1 text-sm text-text-secondary">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

/** Label, control, optional character counter and an inline error tied to the control by aria-describedby. */
export function Field({ id, label, hint, error, counter, children }: { id: string; label: string; hint?: string; error?: string; counter?: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {counter && <span className="font-mono text-xs text-text-secondary" aria-hidden="true">{counter}</span>}
      </div>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-text-secondary">{hint}</p>}
      <p id={`${id}-err`} role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">{error ?? ""}</p>
    </div>
  );
}

/** Saving state and the saved confirmation, announced politely. Always rendered so the live region exists before it speaks. */
export function SaveStatus({ saving, message, error }: { saving: boolean; message: string; error?: string }) {
  return (
    <div className="min-h-5 text-sm" aria-live="polite" role="status">
      {saving ? <span className="text-text-secondary">Saving…</span> : error ? <span className="font-semibold text-danger">{error}</span> : message ? <span className="text-accent">{message}</span> : null}
    </div>
  );
}
