import type { NodeState } from "./types";

/**
 * A node state shown as ICON + TEXT + colour: never colour alone (docs 01 §3).
 * Icons are decorative (aria-hidden); the text carries the meaning.
 */
const META: Record<NodeState, { label: string; tone: string; icon: React.ReactNode }> = {
  not_started: { label: "Not started", tone: "text-text-secondary border-border", icon: <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /> },
  in_progress: { label: "In progress", tone: "text-info border-info/50", icon: <><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" /></> },
  completed: { label: "Completed", tone: "text-success border-success/50", icon: <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /> },
  locked: { label: "Locked", tone: "text-warning border-warning/50", icon: <><rect x="3.5" y="7" width="9" height="6.5" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.5" /></> },
  optional: { label: "Optional", tone: "text-text-secondary border-border border-dashed", icon: <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /> },
};

export function StateBadge({ state }: { state: NodeState }) {
  const m = META[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${m.tone}`}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 shrink-0">{m.icon}</svg>
      {m.label}
    </span>
  );
}

export function stateLabel(state: NodeState): string {
  return META[state].label;
}
