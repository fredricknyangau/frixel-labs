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
    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 ease-[var(--ease-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";
  let look =
    "bg-accent text-black hover:bg-accent-hover hover:shadow-[0_0_0_4px_rgb(198_241_21/0.15),0_0_24px_rgb(198_241_21/0.22)] focus-visible:shadow-[0_0_0_4px_rgb(198_241_21/0.15),0_0_24px_rgb(198_241_21/0.22)]";
  if (variant === "secondary") {
    look = "border border-border bg-surface-1 text-text-primary hover:border-neutral-4 hover:bg-surface-2";
  } else if (variant === "danger") {
    look = "border border-danger/40 bg-danger/10 text-danger hover:border-danger/70 hover:bg-danger/15";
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
        className="block min-h-10 w-full rounded-md border border-border bg-surface-0 px-3 text-sm text-text-primary placeholder:text-text-placeholder transition-colors duration-150 hover:border-neutral-4 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent"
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
  tone?: "danger" | "info" | "ok";
  children: ReactNode;
}) {
  const color =
    tone === "danger"
      ? "border-danger/60 text-danger bg-surface-1"
      : tone === "ok"
        ? "border-success/50 text-success bg-surface-1"
        : "border-info/60 text-info bg-surface-1";
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${color}`}>
      {children}
    </p>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-border-card bg-surface-0 p-5 sm:p-6 ${className}`}>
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
        className="block min-h-10 w-full rounded-md border border-border bg-surface-0 px-3 text-sm text-text-primary transition-colors duration-150 hover:border-neutral-4 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent"
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
