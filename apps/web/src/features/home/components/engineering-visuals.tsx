"use client";

import { m } from "framer-motion";
import { Glass } from "@/components/ui/glass";

const EASE = [0.16, 1, 0.3, 1] as const;
const BACKOFF = [1, 2, 4, 8, 16];

const LOGS: [string, string, string][] = [
  ["info", "request.received", "req=9f2c1a"],
  ["info", "request.completed", "req=9f2c1a"],
  ["warn", "dependency.timeout retry=2", "req=b71e04"],
];

/** Backoff bars. Client island: they grow in once when scrolled into view (off under reduced motion via MotionConfig). */
export function BackoffBars() {
  return (
    <Glass className="flex h-36 items-end gap-3 rounded-xl p-4" aria-label="Retry delays: 1, 2, 4, 8 and 16 seconds" role="img">
      {BACKOFF.map((s, i) => (
        <div key={s} className="flex flex-1 flex-col items-center gap-2">
          <m.div
            className="w-full origin-bottom rounded-sm bg-gradient-to-t from-accent/20 to-accent/70"
            style={{ height: `${(s / 16) * 72 + 6}px` }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.2 + i * 0.08 }}
          />
          <span className="font-mono text-xs text-text-secondary">{s}s</span>
        </div>
      ))}
    </Glass>
  );
}

/** Example log lines that fade in one by one. */
export function LogLines() {
  return (
    <Glass className="space-y-2 rounded-xl p-4 font-mono text-xs text-text-secondary">
      {LOGS.map(([lvl, msg, req], i) => (
        <m.p
          key={i}
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.3 + i * 0.15 }}
          className="flex gap-3"
        >
          <span className={lvl === "warn" ? "text-warning" : "text-accent"}>{lvl}</span>
          <span className="min-w-0 flex-1 truncate text-text-primary/90">{msg}</span>
          <span className="shrink-0">{req}</span>
        </m.p>
      ))}
    </Glass>
  );
}
