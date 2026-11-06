import { Glass } from "@/components/ui/glass";
import type { DiagramLane } from "@/features/work/content";

/**
 * Simple architecture diagram in HTML: stacked lanes, nodes joined by arrows. Reads top to
 * bottom and left to right; wraps on narrow screens. Server component, no dependencies.
 * A visually hidden ordered list gives screen readers the same sequence.
 */
export function FlowDiagram({ lanes, caption, label }: { lanes: readonly DiagramLane[]; caption: string; label: string }) {
  return (
    <figure className="mt-8">
      <Glass role="img" aria-label={label} className="p-4 sm:p-6">
        <div aria-hidden className="space-y-3">
          {lanes.map((lane, li) => (
            <div key={lane.label}>
              {li > 0 && <p className="pb-3 pl-2 font-mono text-sm text-text-secondary">↓</p>}
              <p className="eyebrow mb-2">{lane.label}</p>
              <div className="flex flex-wrap items-stretch gap-x-2 gap-y-3">
                {lane.nodes.map((n, ni) => (
                  <div key={n.title} className="flex items-center gap-2">
                    {ni > 0 && <span className="font-mono text-sm text-text-secondary">→</span>}
                    <div className={`rounded-lg border bg-white/[0.03] px-3 py-2 ${n.dashed ? "border-dashed border-white/20" : "border-white/20"}`}>
                      <p className="text-sm leading-tight font-medium text-text-primary">{n.title}</p>
                      {n.sub && <p className="mt-1 font-mono text-xs leading-snug text-text-secondary">{n.sub}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Glass>
      <ol className="sr-only">
        {lanes.map((l) => (
          <li key={l.label}>
            {l.label}: {l.nodes.map((n) => `${n.title}${n.sub ? ` (${n.sub})` : ""}`).join(", then ")}
          </li>
        ))}
      </ol>
      <figcaption className="mt-3 text-sm text-text-secondary">{caption}</figcaption>
    </figure>
  );
}
