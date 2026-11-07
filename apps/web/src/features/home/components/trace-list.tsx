"use client";

import { m } from "framer-motion";

export type TraceRow = { id: number; time: string; event: string; stage: string; fresh?: boolean };

/** The trace holds exactly this many rows: the state array is capped to it and the box is this tall. */
export const TRACE_ROWS = 6;
const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Example delivery events. Decorative and hidden from assistive tech: the content is
 * made-up sample data, and a self-updating list would only add noise.
 *
 * It cannot grow the hero: rows have no exit animation (React unmounts a dropped row at
 * once), the data is capped to TRACE_ROWS by the owner, and this <ul> is a fixed-height,
 * overflow-hidden box of exactly TRACE_ROWS rows (h-5 each, gap-2 between).
 */
export function TraceList({ rows }: { rows: readonly TraceRow[] }) {
  return (
    <ul
      aria-hidden
      data-trace-rows
      // 6 rows * 1.25rem + 5 gaps * 0.5rem = 10rem.
      className="flex h-40 flex-col gap-2 overflow-hidden font-mono text-xs"
    >
      {rows.slice(0, TRACE_ROWS).map((r) => (
        <m.li
          key={r.id}
          initial={r.fresh ? { opacity: 0, y: -6, filter: "blur(6px)" } : false}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="grid h-5 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-text-secondary sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]"
        >
          <span className="max-sm:hidden">{r.time}</span>
          <span className="truncate text-accent">{r.event}</span>
          <span className="text-right">{r.stage}</span>
        </m.li>
      ))}
    </ul>
  );
}
