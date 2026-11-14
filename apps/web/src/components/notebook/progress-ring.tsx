/**
 * A circular progress mark WITH its text equivalent ("3 of 9"). The ring is decorative
 * (aria-hidden); the visible text carries the value, so nothing depends on the drawing.
 */
export function ProgressRing({ value, max, label, size = 44, className = "" }: { value: number; max: number; label?: string; size?: number; className?: string }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <svg aria-hidden focusable="false" viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
          <circle cx="22" cy="22" r={r} fill="none" strokeWidth="3.5" className="stroke-[var(--page-line,var(--color-border))]" />
          <circle cx="22" cy="22" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round" className="stroke-[var(--page-text,var(--color-accent))]" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 300ms ease" }} />
        </svg>
        <span className="relative font-mono text-[0.7rem] text-[var(--page-text,var(--color-text-primary))]">{value}/{max}</span>
      </span>
      {label && <span className="text-sm text-[var(--page-text-2,var(--color-text-secondary))]">{label}</span>}
    </span>
  );
}
