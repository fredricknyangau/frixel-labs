/**
 * A horizontal bar for a 0..1 rate, drawn as inline SVG (no chart library). The value is always printed as text
 * beside the bar, so colour and length are never the only carrier of meaning. A null rate means "nobody yet".
 */
export function RateBar({ value, label }: { value: number | null; label: string }) {
  const width = 96;
  if (value === null) return <span className="text-xs text-text-secondary">no data</span>;
  const pct = Math.round(value * 100);
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={width} height={8} role="img" aria-label={`${label}: ${pct}%`} className="shrink-0">
        <rect width={width} height={8} rx={4} fill="#1F1F1F" />
        <rect width={Math.max(value * width, value > 0 ? 3 : 0)} height={8} rx={4} fill="#C6F115" />
      </svg>
      <span className="w-10 font-mono text-xs">{pct}%</span>
    </span>
  );
}
