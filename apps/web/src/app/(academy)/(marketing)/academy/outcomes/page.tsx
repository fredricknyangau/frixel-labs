import { PageHeader, Block } from "@/components/shared/page-header";
import { Section } from "@/components/ui/section";
import { apiGet } from "@/lib/api";
import { academyMetadata } from "@/lib/metadata";

export const metadata = academyMetadata({ path: "/outcomes", title: "Pilot outcomes", description: "Real aggregate results from the Frixel Academy pilot. Figures based on fewer than 10 learners are hidden." });
export const dynamic = "force-dynamic";

type Fig = { status: "ok"; value: number; learners: number } | { status: "not_enough_data"; message: string };
type Outcomes = { asOf: string; minimumLearnersPerFigure: number; figures: Record<string, Fig>; notes: string[] };
const ROWS: [string, string, string, string][] = [
  ["learnersStarted", "Learners who started", "", "People who opened at least one lesson."],
  ["lessonsCompleted", "Lessons completed", "", "Lessons finished by learners (confirmed and, where there is a quiz, passed)."],
  ["medianFirstAttemptScore", "Median first-attempt quiz score", "%", "Half of first attempts scored at or below this."],
  ["medianDelayedScore", "Median score on a retake a week or more later", "%", "Only learners who chose to retake are counted, so this is not a random sample."],
  ["capstonesSubmitted", "Learners who submitted capstone evidence", "", "At least one milestone submitted."],
  ["capstonesAccepted", "Capstones accepted", "", "All eight milestones accepted by a reviewer."],
  ["defensesPassed", "Capstone defences passed", "", "A learner explained and changed their own work with a reviewer."],
  ["methodKeepRate", "Study methods kept after a trial", "%", "Of trials that ended, the share the learner chose to keep."],
];

export default async function OutcomesPage() {
  const res = await apiGet<Outcomes>("/academy/outcomes");
  const o = res.ok ? res.data : null;
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Frixel Academy" title="Pilot" serif="outcomes." body="Real numbers from the pilot, with plain explanations. We show nothing we cannot back with data." />
      <Section variant="ruled" aria-label="Pilot outcomes">
        {!o ? <p className="px-4 py-10 sm:px-6">Outcomes are not available right now.</p> : (
          <>
            <Block title={`As of ${new Date(o.asOf).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`}>
              <p>Any figure based on fewer than {o.minimumLearnersPerFigure} learners is hidden, because small numbers can identify people and mislead. The Academy is free during the pilot.</p>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {ROWS.map(([k, label, unit, help]) => {
                  const f = o.figures[k]!;
                  return (
                    <div key={k} className="rounded-xl border border-border p-4">
                      <dt className="text-sm text-text-secondary">{label}</dt>
                      <dd className="mt-1 text-2xl font-bold">{f.status === "ok" ? <>{f.value}{unit}<span className="ml-2 text-sm font-normal text-text-secondary">from {f.learners} learners</span></> : <span className="text-base font-medium text-text-secondary">Not enough data yet</span>}<span className="mt-1 block text-sm font-normal text-text-secondary">{help}</span></dd>
                    </div>
                  );
                })}
              </dl>
            </Block>
            <Block title="What these numbers do not mean">
              <ul className="list-disc space-y-1 pl-5">{o.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </Block>
          </>
        )}
      </Section>
    </main>
  );
}
