import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Small status dot. Static: nothing on the site pulses to imply a live system. */
  dot?: boolean;
  tone?: "neutral" | "accent";
}

export function Badge({ dot = false, tone = "neutral", className = "", children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs text-text-secondary ${
        tone === "accent" ? "border-accent/40 bg-accent/[0.06] text-text-primary" : "border-border bg-white/[0.02]"
      } ${className}`}
      {...props}
    >
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />}
      {children}
    </span>
  );
}
