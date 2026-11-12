import type { ReactNode } from "react";
import { StatusPill, type PillVariant } from "./status-pill";

export interface EmptyStateProps {
  statusPill?: {
    label: string;
    variant?: PillVariant;
    status?: string;
  };
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function EmptyState({
  statusPill,
  title,
  description,
  action,
  className = "",
  children,
}: EmptyStateProps) {
  return (
    <div
      className={`card flex flex-col items-start gap-3 p-6 sm:p-8 bg-surface-0 border border-border-card rounded-[10px] ${className}`}
    >
      {statusPill ? (
        <StatusPill
          variant={statusPill.variant}
          status={statusPill.status}
          label={statusPill.label}
        />
      ) : null}

      <div className="flex flex-col gap-1 max-w-xl">
        <h3 className="m-0 text-base font-semibold text-text-primary tracking-[-0.01em]">
          {title}
        </h3>
        <p className="m-0 text-[13.5px] text-text-secondary leading-relaxed">
          {description}
        </p>
      </div>

      {action ? <div className="mt-1">{action}</div> : null}
      {children}
    </div>
  );
}

