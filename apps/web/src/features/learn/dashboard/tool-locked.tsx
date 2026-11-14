import type { ToolState } from "@/features/study/types";
import { Button } from "@/components/ui/button";

/** What a learner sees on a tool page that has not opened yet: what it is, what opens it, and the one step that gets there. */
export function ToolLocked({ title, what, state }: { title: string; what: string; state: ToolState }) {
  const left = state.need - state.have;
  return (
    <section aria-labelledby="locked-h" className="flex max-w-xl flex-col gap-4 rounded-xl border border-dashed border-neutral-4 p-6">
      <p className="fx-mono-label text-fx-subtle">OPENS AS YOU GO</p>
      <h1 id="locked-h" className="fx-title">{title} opens later</h1>
      <p className="text-text-secondary">{what}</p>
      <p className="text-sm"><span className="font-semibold">{state.opensWhen}.</span>{state.need > 1 && <span className="text-text-secondary"> {state.have} of {state.need} done, {left} to go.</span>}</p>
      <div><Button shape="md" href="/learn">Back to your next step</Button></div>
    </section>
  );
}
