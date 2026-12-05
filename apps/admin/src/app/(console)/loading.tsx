/** Console-wide skeleton: a title, a filter row and a table, which is the shape of most pages. Respects reduced motion. */
export default function ConsoleLoading() {
  const bar = "rounded bg-surface-1 motion-safe:animate-pulse";
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <div className={`${bar} h-8 w-56`} />
      <div className="flex gap-2"><div className={`${bar} h-8 w-24`} /><div className={`${bar} h-8 w-24`} /><div className={`${bar} h-8 w-24`} /></div>
      <div className="overflow-hidden rounded-[10px] border border-border-card bg-surface-0">
        <div className="h-[34px] border-b border-border-card" />
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-border-subtle px-3.5 py-3.5 last:border-0">
            <div className={`${bar} h-4 w-24`} /><div className={`${bar} h-4 flex-1`} /><div className={`${bar} h-4 w-16`} />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
