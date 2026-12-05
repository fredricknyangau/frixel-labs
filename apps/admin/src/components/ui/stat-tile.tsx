import type { ReactNode } from "react";

export interface StatTileProps {
  label: string;
  value: number | string;
  of?: number | null;
  prior?: number | null;
  unit?: "count" | "hours";
  series?: number[];
  delta?: string;
  freshness?: string;
  className?: string;
  children?: ReactNode;
}

function calculateDefaultDelta(
  current: number | string,
  prior?: number | null,
  unit?: "count" | "hours"
): string {
  if (prior === undefined || prior === null) return "no prior window";
  const numCurrent = typeof current === "number" ? current : parseFloat(current);
  if (isNaN(numCurrent)) return "steady";

  if (unit === "hours") {
    const diff = numCurrent - prior;
    const sign = diff > 0 ? "+" : "";
    return `${sign}${diff.toFixed(1)} h vs prior 7d`;
  }

  if (prior === 0) {
    return numCurrent > 0 ? `+${numCurrent} vs prior 7d` : "steady";
  }

  const pct = Math.round(((numCurrent - prior) / prior) * 100);
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct}% vs prior 7d`;
}

function renderSparkline(series?: number[]): ReactNode {
  const width = 120;
  const height = 36;
  const padding = 3;

  if (!series || series.length < 2) {
    // Default flat line if no series data
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="var(--color-neutral-4)"
          strokeWidth="1.5"
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const min = Math.min(...series);
  const max = Math.max(...series);
  const range = max - min;

  const points = series
    .map((val, idx) => {
      const x = (idx / (series.length - 1)) * (width - padding * 2) + padding;
      const y =
        range === 0
          ? height / 2
          : height - padding - ((val - min) / range) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polyline
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function StatTile({
  label,
  value,
  of,
  prior,
  unit,
  series,
  delta,
  freshness,
  className = "",
}: StatTileProps) {
  const resolvedDelta = delta ?? calculateDefaultDelta(value, prior, unit);
  const formattedValue =
    typeof value === "number" && unit === "hours" ? `${value.toFixed(1)} h` : value;

  return (
    <div
      className={`card flex flex-col gap-3 p-4 sm:p-5 bg-surface-0 border border-border-card rounded-[var(--radius-card)] transition-colors duration-150 hover:border-neutral-4/70 ${className}`}
    >
      <div className="flex justify-between items-baseline gap-2">
        <span className="font-mono text-[11px] tracking-[0.08em] uppercase text-text-meta">
          {label}
        </span>
        {freshness ? <span className="font-mono text-[11.5px] text-text-meta">{freshness}</span> : null}
      </div>

      <div className="flex justify-between items-end gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="font-mono text-[26px] font-medium tracking-tight text-text-primary leading-none">
            {formattedValue}
            {of !== undefined && of !== null ? (
              <span className="text-text-secondary text-lg font-normal"> / {of}</span>
            ) : null}
          </span>
          <span className="text-[12.5px] text-text-secondary truncate">
            {resolvedDelta}
          </span>
        </div>

        {renderSparkline(series)}
      </div>
    </div>
  );
}

