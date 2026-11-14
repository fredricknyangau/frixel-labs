import Link from "next/link";
import type { ToolState } from "@/features/study/types";

/** What a learner sees on a tool page that has not opened yet: what it is, what opens it, and the one step that gets there. */
export function ToolLocked({ title, what, state }: { title: string; what: string; state: ToolState }) {
  const left = state.need - state.have;
  return (
    <section aria-labelledby="locked-h" className="flex max-w-xl flex-col gap-4 rounded-xl border border-dashed border-neutral-4 p-6">
      <p className="font-mono text-[0.6875rem] tracking-[0.08em] text-fx-subtle">OPENS AS YOU GO</p>
      <h1 id="locked-h" className="fx-title">{title} opens later</h1>
      <p className="text-text-secondary">{what}</p>
      <p className="text-sm"><span className="font-semibold">{state.opensWhen}.</span>{state.need > 1 && <span className="text-fx-muted"> {state.have} of {state.need} done, {left} to go.</span>}</p>
      <div><Link href="/learn" className="inline-flex min-h-11 items-center rounded-md bg-accent px-[18px] font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Back to your next step</Link></div>
    </section>
  );
}
