import type { ElementType, ReactNode } from "react";
import { Bracket } from "./marks";

/** A notebook surface: graph paper, ruled paper or plain. Subtle by design (reading contrast is never reduced). */
export function NotebookPanel({
  as: Tag = "div",
  variant = "grid",
  className = "",
  children,
  ...rest
}: { as?: ElementType; variant?: "grid" | "ruled" | "plain"; className?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const surface = variant === "grid" ? "nb-grid" : variant === "ruled" ? "nb-ruled" : "bg-surface-1";
  return (
    <Tag className={`nb-panel ${surface} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** A note in the margin: on wide screens it sits beside the text, on narrow ones it follows it inline. */
export function MarginNote({ label = "Margin note", children, className = "" }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <aside className={`relative border-l-2 border-accent py-0.5 pl-3 text-sm leading-relaxed text-text-secondary ${className}`}>
      <p className="font-mono text-[0.7rem] uppercase tracking-[0.08em] text-text-primary">{label}</p>
      <div className="mt-1">{children}</div>
    </aside>
  );
}

/** A callout with a drawn bracket and a visible text label. */
export function BracketCallout({ label, children, className = "", color }: { label: string; children: ReactNode; className?: string; color?: string }) {
  return (
    <aside className={`relative rounded-r-lg bg-white/[0.03] py-3 pl-6 pr-4 ${className}`}>
      <Bracket color={color} />
      <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-primary">{label}</p>
      <div className="mt-1.5 text-sm leading-relaxed text-text-secondary">{children}</div>
    </aside>
  );
}
