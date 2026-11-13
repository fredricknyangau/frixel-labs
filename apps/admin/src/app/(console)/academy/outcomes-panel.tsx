import { Card, StatusPill } from "@/components/ui";
import type { OutcomeFigure, OutcomesPreview } from "@/lib/types";

const LABELS: Record<string, { label: string; unit: string }> = {
  learnersStarted: { label: "Learners started", unit: "" },
  lessonsCompleted: { label: "Lessons completed", unit: "" },
  medianFirstAttemptScore: { label: "Median first-attempt score", unit: "%" },
  medianDelayedScore: { label: "Median delayed score", unit: "%" },
  capstonesSubmitted: { label: "Capstones submitted", unit: "" },
  capstonesAccepted: { label: "Capstones accepted", unit: "" },
  defensesPassed: { label: "Defences passed", unit: "" },
  methodKeepRate: { label: "Study-method keep rate", unit: "%" },
};

function Value({ figure, unit }: { figure: OutcomeFigure; unit: string }) {
  return figure.status === "ok" ? (
    <span><span className="font-mono text-lg">{figure.value}{unit}</span> <span className="text-xs text-text-secondary">across {figure.learners} learners</span></span>
  ) : (
    <StatusPill variant="mute">hidden: fewer than 10 learners</StatusPill>
  );
}

/** What the public outcomes page would show right now, and how many figures the 10-learner rule is hiding. */
export function OutcomesPanel({ data }: { data: OutcomesPreview }) {
  const entries = Object.entries(data.figures);
  return (
    <section aria-labelledby="h-outcomes" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="h-outcomes" className="m-0 text-[15px] font-semibold">Public outcomes preview</h2>
        <p className="m-0 text-sm text-text-secondary">
          Exactly what the public outcomes page returns. <strong>{data.suppressed} of {entries.length}</strong> figures are hidden because fewer than {data.minimumLearnersPerFigure} learners are behind them. As of {new Date(data.as_of).toISOString().slice(0, 16).replace("T", " ")} UTC.
        </p>
      </div>
      <Card>
        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,16rem)_1fr]">
          {entries.map(([key, figure]) => (
            <div key={key} className="contents">
              <dt className="text-sm text-text-secondary">{LABELS[key]?.label ?? key}</dt>
              <dd className="m-0"><Value figure={figure} unit={LABELS[key]?.unit ?? ""} /></dd>
            </div>
          ))}
        </dl>
      </Card>
      <ul className="m-0 list-disc space-y-1 pl-5 text-xs text-text-secondary">
        {data.notes.map((n) => <li key={n}>{n}</li>)}
      </ul>
    </section>
  );
}
