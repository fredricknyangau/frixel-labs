import type { ToolState } from "@/features/study/types";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

/** What a learner sees on a tool page that has not opened yet: what it is, what opens it, and the one step that gets there. */
export function ToolLocked({ title, what, state, as: H = "h1" }: { title: string; what: string; state: ToolState; /** `h2` when a page header already holds the h1 (the dashboard tabs). */ as?: "h1" | "h2" }) {
  const left = state.need - state.have;
  return (
    <section aria-labelledby="locked-h" className="flex max-w-xl flex-col gap-4 rounded-xl border border-dashed border-neutral-4 p-6">
      <p className="fx-mono-label text-fx-subtle">OPENS AS YOU GO</p>
      <H id="locked-h" className="fx-title">{title} opens later</H>
      <p className="text-text-secondary">{what}</p>
      <p className="text-sm"><span className="font-semibold">{state.opensWhen}.</span>{state.need > 1 && <span className="text-text-secondary"> {state.have} of {state.need} done, {left} to go.</span>}</p>
      <div><Button shape="md" href={routes.learnHref()}>Back to your next step</Button></div>
    </section>
  );
}
