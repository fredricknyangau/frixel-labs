import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/** Small primitives (ADR-0018: admin builds its own; accent only for primary actions and focus). */

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" }) {
  const base = "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  const look =
    variant === "primary"
      ? "bg-accent text-black hover:bg-accent-hover"
      : "border border-border bg-surface-1 text-text-primary hover:bg-surface-2";
  return <button className={`${base} ${look} ${className}`} {...props} />;
}

export function Field({ label, hint, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="block min-h-11 w-full rounded-md border border-border bg-surface-1 px-3 text-text-primary placeholder:text-text-secondary"
        {...props}
      />
      {hint ? <p id={`${id}-hint`} className="text-sm text-text-secondary">{hint}</p> : null}
    </div>
  );
}

export function Alert({ tone = "danger", children }: { tone?: "danger" | "info"; children: ReactNode }) {
  const color = tone === "danger" ? "border-danger text-danger" : "border-info text-info";
  return <p role="alert" className={`rounded-md border bg-surface-1 px-3 py-2 text-sm ${color}`}>{children}</p>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[var(--radius-card)] border border-border bg-surface-1 p-5 ${className}`}>{children}</section>;
}

/** Status is text plus colour, never colour alone. */
export function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs text-text-secondary">{children}</span>;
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
  // Text is the status; colour only reinforces it.
  return <span className={`rounded border px-2 py-0.5 font-mono text-xs ${tone[status] ?? "border-border"}`}>{status.replace(/_/g, " ")}</span>;
}

export function Select({ label, id, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <select id={id} className="block min-h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-text-primary" {...props}>{children}</select>
    </div>
  );
}
