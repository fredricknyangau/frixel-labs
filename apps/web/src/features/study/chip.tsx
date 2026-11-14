import type { ButtonHTMLAttributes } from "react";
import { focusRing } from "@/components/ui/focus";

export type Surface = "dark" | "paper";

/**
 * The one chip: a pill toggle (`aria-pressed`) for choices such as session length, weekly goal, level or theme.
 * Selected is lime-filled on dark surfaces and ink-filled on paper; a picker never changes style within a surface.
 * Colours come from tokens (`accent`, `--ink`, `--paper`); never raw hex.
 */
export function chipClass(on: boolean, surface: Surface = "dark"): string {
  const base = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-4 text-sm font-medium ${focusRing} disabled:opacity-50`;
  if (surface === "paper") return `${base} border-[var(--ink)] ${on ? "bg-[var(--ink)] text-[var(--paper)]" : "bg-transparent text-[var(--ink)]"}`;
  return `${base} ${on ? "border-accent bg-accent text-canvas" : "border-neutral-4 text-text-primary"}`;
}

export function Chip({ on, surface = "dark", className = "", ...props }: { on: boolean; surface?: Surface } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed">) {
  return <button type="button" aria-pressed={on} className={`${chipClass(on, surface)} ${className}`} {...props} />;
}
