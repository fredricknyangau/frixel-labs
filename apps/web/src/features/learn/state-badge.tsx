import { CheckIcon, LockIcon } from "@/components/ui/icons";
import type { NodeState } from "./types";

/**
 * A node state shown as ICON + TEXT + colour: never colour alone (docs 01 §3).
 * Icons are decorative (aria-hidden); the text carries the meaning. Lock and check come from `components/ui/icons`,
 * so they look identical everywhere; the three shapes only used here are drawn locally in the same style.
 */
const Local = ({ children }: { children: React.ReactNode }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{children}</svg>
);

const META: Record<NodeState, { label: string; tone: string; icon: React.ReactNode }> = {
  not_started: { label: "Not started", tone: "text-text-secondary border-border", icon: <Local><circle cx="8" cy="8" r="5.5" /></Local> },
  in_progress: { label: "In progress", tone: "text-info border-info/50", icon: <Local><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" /></Local> },
  completed: { label: "Completed", tone: "text-success border-success/50", icon: <CheckIcon /> },
  locked: { label: "Locked", tone: "text-warning border-warning/50", icon: <LockIcon /> },
  optional: { label: "Optional", tone: "text-text-secondary border-border border-dashed", icon: <Local><path d="M8 3v10M3 8h10" /></Local> },
};

export function StateBadge({ state }: { state: NodeState }) {
  const m = META[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${m.tone}`}>
      {m.icon}
      {m.label}
    </span>
  );
}

export function stateLabel(state: NodeState): string {
  return META[state].label;
}
