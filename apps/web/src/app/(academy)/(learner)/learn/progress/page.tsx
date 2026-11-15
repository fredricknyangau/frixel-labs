import Link from "next/link";
import { loadJourney } from "@/features/learn/dashboard/journey";
import { DashboardHeader } from "@/features/learn/dashboard/header";
import { StateBadge, type Status } from "@/features/learn/state-badge";
import { paths, routes } from "@/lib/routes";

export const metadata = { title: "Your progress", robots: { index: false } };
export const dynamic = "force-dynamic";

const mono = "fx-mono-label";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Progress (journey v2): the path one module at a time, the learner's own numbers, and which tools are open. */
export default async function Progress() {
  const j = await loadJourney(paths.progress());
  const { d, week, ov, unlocks, modules, current, capstone } = j;
  const total = modules.reduce((a, m) => a + m.total, 0);
  const done = modules.reduce((a, m) => a + m.completed, 0);
  const last = modules.length - 1;

  return (
    <main id="main-content" tabIndex={-1} className="fx-page gap-6">
      <DashboardHeader h={j} active="progress" journalLocked={!unlocks.journal.open} tagline="Where you are on the path." />
      <div className="flex flex-col gap-1.5">
        {d.path && <p className="fx-mono-label text-fx-subtle">{d.path.title.toUpperCase()}</p>}
        <h2 className="text-h3 font-semibold">Your progress</h2>
      </div>

      {modules.length > 0 && (
        <section aria-labelledby="path-h" className="fx-card flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="path-h" className="text-base font-semibold">The path, one module at a time</h2>
            <span className={`${mono} text-fx-subtle`}>{done} OF {total} LESSONS</span>
          </div>
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            {modules.map((m, i) => {
              const now = m.key === current?.key;
              const state: Status = m.status === "done" ? "completed" : now ? "now" : i === last && capstone ? "capstone" : m.status === "locked" ? "locked" : "open";
              return (
                <li key={m.key} aria-current={now ? "step" : undefined} className={`flex flex-col gap-2 rounded-lg border p-4 ${now ? "border-accent/60 bg-accent/[0.04]" : m.status === "locked" ? "border-dashed border-border" : "border-border"}`}>
                  <span className="flex items-center justify-between gap-2"><span className={`${mono} text-fx-subtle`}>{m.number ? `MODULE ${m.number}` : "MODULE"}</span><StateBadge state={state} /></span>
                  <span className={`text-[0.9375rem] font-semibold ${m.status === "locked" ? "text-text-secondary" : ""}`}>{m.title}</span>
                  <span className="text-xs text-fx-subtle">{m.status === "locked" ? `${m.total} lesson${m.total === 1 ? "" : "s"}` : `${m.completed} of ${m.total}`}</span>
                  <div aria-hidden="true" className="h-[3px] overflow-hidden rounded-sm bg-border"><div className={`h-full ${m.status === "done" ? "bg-accent-dim" : "bg-accent"}`} style={{ width: `${(m.completed / m.total) * 100}%` }} /></div>
                </li>
              );
            })}
          </ol>
          <p className="text-[0.8125rem] text-text-secondary">Each module opens when the lesson before it is complete.</p>
          <div className="flex flex-wrap gap-4">
            <Link href={routes.mapHref()} className="inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline">Open the full roadmap</Link>
            {d.capstone && <Link href={routes.capstoneHref(d.capstone.slug)} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Capstone: {d.capstone.title} ({d.capstone.accepted}/{d.capstone.total})</Link>}
          </div>
        </section>
      )}

      {ov && (
        <section aria-labelledby="stats-h" className="flex flex-col gap-3">
          <h2 id="stats-h" className="text-base font-semibold">Your numbers</h2>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-px overflow-hidden rounded-xl border border-border bg-border">
            {[
              { label: "Focus this week", value: `${ov.focus.total} min`, sub: `${week?.sessionsDone ?? 0} session${week?.sessionsDone === 1 ? "" : "s"}` },
              { label: "Days studied this week", value: `${ov.focus.daysStudied} of 7`, sub: "Monday to Sunday" },
              { label: "First-try answers", value: ov.firstTry.total ? `${ov.firstTry.right} of ${ov.firstTry.total}` : "—", sub: ov.firstTry.total ? "all time" : "no quizzes yet" },
              { label: "Lessons done", value: String(ov.lessonsDone), sub: total ? `of ${total} on your path` : "on your path" },
            ].map((s) => (
              <li key={s.label} className="flex flex-col gap-1.5 bg-black p-5"><span className="text-xs text-text-secondary">{s.label}</span><span className="font-mono text-[1.75rem] tracking-tight">{s.value}</span><span className="text-xs text-fx-subtle">{s.sub}</span></li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-4">
        {ov && (
          <section aria-labelledby="focus-h" className="fx-card flex min-w-0 flex-[3_1_400px] flex-col gap-[18px]">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="focus-h" className="text-base font-semibold">Focus minutes</h2><span className="font-mono text-xs text-fx-subtle">{ov.focus.total} MIN · THIS WEEK</span></div>
            <div role="img" aria-label={`Focus minutes by day: ${ov.focus.minutes.map((m, k) => `${FULL_DAYS[k]} ${k > ov.focus.todayIndex ? "not yet" : m}`).join(", ")}`} className="grid h-[180px] grid-cols-7 items-end gap-2.5 border-b border-neutral-4">
              {ov.focus.minutes.map((m, k) => {
                const future = k > ov.focus.todayIndex;
                return (
                  <div key={k} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="font-mono text-[0.6875rem] text-text-secondary">{future ? "—" : m}</span>
                    <div className={`w-full max-w-9 rounded-t ${future ? "bg-transparent" : m === 0 ? "bg-neutral-4" : k === ov.focus.todayIndex ? "bg-accent" : "bg-accent-dim"}`} style={{ height: Math.max(2, Math.round(Math.min(m / 60, 1) * 140)) }} />
                  </div>
                );
              })}
            </div>
            <div aria-hidden="true" className="grid grid-cols-7 gap-2.5">{DAYS.map((n, k) => <span key={n} className={`text-center text-xs ${k === ov.focus.todayIndex ? "text-accent" : "text-fx-subtle"}`}>{k === ov.focus.todayIndex ? "Today" : n}</span>)}</div>
          </section>
        )}

        <section aria-labelledby="trial-h" className="fx-card flex min-w-0 flex-[2_1_320px] flex-col gap-4">
          <div className="flex flex-col gap-1"><h2 id="trial-h" className="text-base font-semibold">Which method works for you?</h2><span className="text-[0.8125rem] text-text-secondary">First-try quiz answers by how you studied. Your data, not a rule.</span></div>
          {ov && ov.methods.length > 0 ? (
            <>
              <ul className="flex flex-col gap-3.5">
                {ov.methods.map((m) => (
                  <li key={m.slug} className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{m.name}</span><span className="font-mono text-xs text-text-secondary">{m.total ? `${m.right}/${m.total}` : "no quiz"} · {m.sessions} {m.sessions === 1 ? "session" : "sessions"}</span></div>
                    <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-border"><div className="h-full" style={{ width: `${m.total ? Math.round((m.right / m.total) * 100) : 0}%`, background: m.sessions < 2 ? "repeating-linear-gradient(45deg, var(--color-accent) 0, var(--color-accent) 4px, var(--color-accent-shade) 4px, var(--color-accent-shade) 8px)" : "var(--color-accent)" }} /></div>
                  </li>
                ))}
              </ul>
              {ov.methods.some((m) => m.sessions < 2) && <p className="border-t border-border pt-3.5 text-[0.8125rem] leading-normal text-text-secondary">Too early to call: striped bars have fewer than two sessions. Two sessions per method and it starts to mean something.</p>}
            </>
          ) : <p className="text-sm text-text-secondary">No method data yet. Pick a method in the plan step of a session; after two sessions each, you can compare them here.</p>}
        </section>
      </div>

      <section aria-labelledby="tools-h" className="fx-card flex flex-col gap-3">
        <h2 id="tools-h" className="text-base font-semibold">Tools you unlock</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead><tr className={`${mono} text-left text-fx-subtle`}><th scope="col" className="py-2 pr-4 font-medium">TOOL</th><th scope="col" className="py-2 pr-4 font-medium">OPENS WHEN</th><th scope="col" className="py-2 font-medium">STATUS</th></tr></thead>
            <tbody>
              {[
                { name: "Journal", href: routes.journalHref(), s: unlocks.journal, when: "You finish your first session" },
                { name: "Review", href: routes.reviewHref(), s: unlocks.review, when: "You take your first quiz" },
                { name: "Method trial", href: routes.methodHref(), s: unlocks.method, when: "You complete 3 sessions" },
              ].map((t) => (
                <tr key={t.name} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 text-left font-semibold">{t.s.open ? <Link href={t.href} className="inline-flex min-h-11 items-center underline underline-offset-4">{t.name}</Link> : t.name}</th>
                  <td className="py-3 pr-4 text-text-secondary">{t.when}</td>
                  <td className={`py-3 ${t.s.open ? "text-accent" : "text-fx-subtle"}`}>{t.s.open ? "Open" : t.s.need > 1 ? `${t.s.need - t.s.have} more session${t.s.need - t.s.have === 1 ? "" : "s"}` : "Locked"}</td>
                </tr>
              ))}
              <tr className="border-t border-border">
                <th scope="row" className="py-3 pr-4 text-left font-semibold">Capstone and portfolio</th>
                <td className="py-3 pr-4 text-text-secondary">The focus of module 06</td>
                <td className="py-3 text-fx-subtle">Milestones in lessons are optional practice</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
