export * from "./ui/status-pill";
export * from "./ui/stat-tile";
export * from "./ui/empty-state";
export * from "./ui/entity-drawer";
export * from "./ui/confirm-dialog";
export * from "./ui/detail-page";
export * from "./ui/data-table";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/** Small primitives (ADR-0018: admin builds its own; accent only for primary actions and focus). */

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  const base =
    "inline-flex min-h-[32px] items-center justify-center rounded-md px-3.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap";
  let look = "bg-accent text-black hover:bg-accent-hover";
  if (variant === "secondary") {
    look = "border border-border bg-surface-1 text-text-primary hover:bg-surface-2";
  } else if (variant === "danger") {
    look = "border border-[#4A2421] bg-[#140A09] text-[#FF9A92] hover:bg-[#200D0C]";
  } else if (variant === "ghost") {
    look = "border border-transparent bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-1";
  }

  return <button className={`${base} ${look} ${className}`} {...props} />;
}

export function Field({
  label,
  hint,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-text-secondary">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="block min-h-[34px] w-full rounded-md border border-border bg-[#0A0A0A] px-3 text-sm text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-accent"
        {...props}
      />
      {hint ? <p id={`${id}-hint`} className="text-xs text-text-meta">{hint}</p> : null}
    </div>
  );
}

export function Alert({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "info";
  children: ReactNode;
}) {
  const color = tone === "danger" ? "border-danger text-danger bg-[#150A09]" : "border-info text-info bg-surface-1";
  return (
    <p role="alert" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${color}`}>
      {children}
    </p>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-border-card bg-surface-0 p-5 ${className}`}>
      {children}
    </section>
  );
}

/** Status is text plus colour, never colour alone. */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs text-text-secondary">
      {children}
    </span>
  );
}

export function StatusChip({ status }: { status: string }) {
  const tone: Record<string, string> = {
    pending: "text-warning border-warning",
    open: "text-info border-info",
    approved: "text-success border-success",
    used: "text-success border-success",
    rejected: "text-danger border-danger",
    revoked: "text-danger border-danger",
    expired: "text-text-secondary border-border",
    up: "text-success border-success",
    down: "text-danger border-danger",
    not_configured: "text-text-secondary border-border",
    live: "text-success border-success",
    pilot: "text-info border-info",
    internal: "text-text-secondary border-border",
  };
  return (
    <span className={`rounded border px-2 py-0.5 font-mono text-xs ${tone[status] ?? "border-border"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function Select({
  label,
  id,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-text-secondary">
        {label}
      </label>
      <select
        id={id}
        className="block min-h-[34px] w-full rounded-md border border-border bg-[#0A0A0A] px-3 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-accent"
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
