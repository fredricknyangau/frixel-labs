import Link from "next/link";
import type { Week } from "@/features/study/types";
import { routes } from "@/lib/routes";

const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** "3 of 5 sessions" with a target, "3 sessions this week" without one (ADR-0024). More than 14 sessions shows a bar, not 28 cells. */
export function WeekGoal({ done, target }: { done: number; target: number | null }) {
  if (target === null) {
    return (
      <>
        <div className="flex items-baseline gap-2"><span className="font-mono text-[2.75rem] leading-none">{done}</span><span className="text-text-secondary">{done === 1 ? "session" : "sessions"} this week</span></div>
        <p className="text-[0.8125rem] text-text-secondary">No weekly target. Each session counts. You can set a target in your profile.</p>
      </>
    );
  }
  return (
    <>
      <div className="flex items-baseline gap-2"><span className="font-mono text-[2.75rem] leading-none">{done}</span><span className="text-text-secondary">of {target} sessions</span></div>
      {target <= 14 ? (
        <div aria-hidden="true" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${target}, minmax(0, 1fr))` }}>
          {Array.from({ length: target }, (_, k) => <div key={k} className={`h-2 rounded ${k < done ? "bg-accent" : "bg-neutral-4"}`} />)}
        </div>
      ) : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-neutral-4"><div className="h-full bg-accent" style={{ width: `${Math.min(100, Math.round((done / target) * 100))}%` }} /></div>
      )}
      <p className="text-[0.8125rem] text-text-secondary">{done >= target ? "Goal reached. Anything more is a bonus." : target - done === 1 ? "One more and the week is done." : "Each session counts, whatever the number."}</p>
    </>
  );
}

/** One quiet line from the learner's own study windows. No line without windows; never a nag (ADR-0024). */
export function WindowLine({ next }: { next: NonNullable<Week["nextWindow"]> }) {
  const day = FULL_DAYS[next.weekday]!.slice(0, 3);
  return (
    <p className="text-sm text-text-secondary" data-testid="next-window">
      {next.now ? <>Now: your study window until <span className="font-mono text-text-primary">{next.end}</span>.</> : <>Next study window: <span className="font-mono text-text-primary">{day} {next.start}–{next.end}</span></>}
      {" "}<Link href={routes.studyHref()} className="ml-1 inline-flex min-h-11 items-center text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Start now</Link>
    </p>
  );
}
