import { CheckIcon, DotIcon, LockIcon } from "@/components/ui/icons";
import type { NodeState } from "./types";

/**
 * The one status badge for every lesson, module and tool state: uppercase mono, 11px, ICON + TEXT + colour, never colour alone
 * (docs 01 §3). Icons are decorative (aria-hidden); the text carries the meaning. Lock, check and dot come from
 * `components/ui/icons`, so they look identical everywhere; the shapes only used here are drawn locally in the same style.
 */
export type Status = NodeState | "now" | "open" | "next" | "capstone";

const Local = ({ children }: { children: React.ReactNode }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={12} height={12} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{children}</svg>
);

const META: Record<Status, { label: string; tone: string; icon: React.ReactNode }> = {
  not_started: { label: "Not started", tone: "text-text-secondary border-border", icon: <Local><circle cx="8" cy="8" r="5.5" /></Local> },
  in_progress: { label: "In progress", tone: "text-info border-info/50", icon: <Local><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" /></Local> },
  completed: { label: "Done", tone: "text-success border-success/50", icon: <CheckIcon size={12} /> },
  locked: { label: "Locked", tone: "text-warning border-warning/50", icon: <LockIcon size={12} /> },
  optional: { label: "Optional", tone: "text-text-secondary border-border border-dashed", icon: <Local><path d="M8 3v10M3 8h10" /></Local> },
  now: { label: "Now", tone: "text-accent border-accent/50", icon: <DotIcon size={12} /> },
  open: { label: "Open", tone: "text-text-primary border-line-strong", icon: <Local><circle cx="8" cy="8" r="5.5" /></Local> },
  next: { label: "Up next", tone: "text-text-secondary border-border", icon: <Local><path d="M3 8h10M9 4l4 4-4 4" /></Local> },
  capstone: { label: "Capstone", tone: "text-text-secondary border-line-strong border-dashed", icon: <Local><path d="M8 2.5l1.7 3.6 3.8.5-2.8 2.6.7 3.8L8 11.2l-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" /></Local> },
};

/** `label` overrides the text where the state needs more words ("You are here", "2 more sessions"). */
export function StateBadge({ state, label }: { state: Status; label?: string }) {
  const m = META[state];
  return (
    <span className={`fx-mono-label inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-medium uppercase ${m.tone}`}>
      {m.icon}
      {label ?? m.label}
    </span>
  );
}

export function stateLabel(state: Status): string {
  return META[state].label;
}
