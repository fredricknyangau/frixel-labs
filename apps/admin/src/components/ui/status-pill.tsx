import type { ReactNode } from "react";

export type PillVariant = "warn" | "ok" | "bad" | "mute" | "info" | "lime";

export interface StatusPillProps {
  status?: string;
  variant?: PillVariant;
  label?: string;
  className?: string;
  children?: ReactNode;
  showDot?: boolean;
}

const variantStyles: Record<PillVariant, string> = {
  warn: "text-[#F2B84B] border-[#3E3115] bg-[#130F07]",
  ok: "text-[#5FD98A] border-[#1D3A27] bg-[#08130C]",
  bad: "text-[#FF8F87] border-[#43211E] bg-[#150A09]",
  mute: "text-[#A8ADA4] border-[#2A2A2A] bg-[#0D0D0D]",
  info: "text-[#8DBBF5] border-[#1E3149] bg-[#08101B]",
  lime: "text-[#C6F115] border-[#3A4614] bg-[#0C0F03] font-mono",
};

export function resolveStatusVariant(status?: string): PillVariant {
  if (!status) return "mute";
  const s = status.toLowerCase();
  if (["pending", "awaiting_review", "warning", "needs_attention"].includes(s)) return "warn";
  if (["approved", "active", "used", "live", "up", "ok", "done", "success"].includes(s)) return "ok";
  if (["rejected", "revoked", "down", "suspended", "bad", "danger", "error"].includes(s)) return "bad";
  if (["pilot", "open", "pre_launch", "defense_to_record", "info"].includes(s)) return "info";
  if (["prod", "production", "lime"].includes(s)) return "lime";
  return "mute";
}

export function StatusPill({
  status,
  variant,
  label,
  className = "",
  children,
  showDot = true,
}: StatusPillProps) {
  const resolvedVariant = variant ?? resolveStatusVariant(status);
  const textContent =
    children ?? label ?? (status ? status.replace(/_/g, " ") : "");

  return (
    <span
      className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-medium border whitespace-nowrap box-border ${variantStyles[resolvedVariant]} ${className}`}
    >
      {showDot ? (
        <span
          className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
          aria-hidden="true"
        />
      ) : null}
      <span>{textContent}</span>
    </span>
  );
}

