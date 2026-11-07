import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NotebookPanel, ProgressRing, Highlight } from "@/components/notebook";
import { DraftBanner } from "@/features/learn/draft-banner";
import { StateBadge } from "@/features/learn/state-badge";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import type { Prefs, Trial, Week } from "@/features/study/types";

export const metadata = { title: "Dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

const q = "font-mono text-xs uppercase tracking-[0.08em] text-text-secondary";
const STATUS: Record<string, string> = { not_started: "Not started", submitted: "Submitted, waiting for review", revision_requested: "Revision requested", accepted: "Accepted" };

/** The dashboard answers the five learner questions of docs 00 §1, in order. */
export default async function LearnDashboard() {
  const d = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn") as Dashboard;
  const prefs = unwrap(await apiGet<Prefs>("/academy/me/preferences"), "/learn") as Prefs;
  if (!prefs.onboardingCompleted) redirect("/learn/welcome");
  const [weekRes, setupRes, trialsRes] = await Promise.all([apiGet<Week>("/academy/me/week"), apiGet<{ done: string[] }>("/academy/me/setup-progress"), apiGet<{ items: Trial[] }>("/academy/me/method-trials")]);
  const week = weekRes.ok ? weekRes.data : null;
  const setupDone = setupRes.ok ? setupRes.data.done.length : 0;
  const trial = trialsRes.ok ? trialsRes.data.items.find((t) => t.status === "trying") : undefined;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-12">
      <h1 className="text-h2 font-medium text-balance">Your <Highlight>learning</Highlight></h1>

      {week?.welcomeBack && (
        <section aria-labelledby="wb" className="mt-6 rounded-2xl border border-accent/40 bg-accent/[0.05] p-5">
          <h2 id="wb" className="hand text-3xl font-bold text-accent">Welcome back.</h2>
          <p className="mt-1 text-sm text-text-secondary">
            {week.welcomeBack.lastLesson ? <>You were last on <strong className="text-text-primary">{week.welcomeBack.lastLesson.title}</strong>. </> : null}
            {week.welcomeBack.reviewDue > 0 ? `${week.welcomeBack.reviewDue} review question(s) are waiting. ` : ""}
            Here is one easy way back in: a {week.welcomeBack.suggestedSession.minutes}-minute session.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {week.welcomeBack.suggestedSession.lesson && <Button href={`/learn/courses/${week.welcomeBack.suggestedSession.lesson.courseSlug}/${week.welcomeBack.suggestedSession.lesson.lessonSlug}`} size="md">Open {week.welcomeBack.suggestedSession.lesson.title}</Button>}
            {week.welcomeBack.reviewDue > 0 && <Button href="/learn/review" variant="secondary" size="md">Review first</Button>}
          </div>
        </section>
      )}

      {week && (
        <section aria-label="This week" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border p-4"><p className="text-sm text-text-secondary">This week</p><p className="mt-1 text-2xl font-bold">{week.sessionsDone} <span className="text-base font-medium text-text-secondary">of {week.sessionTarget} sessions</span></p><div className="mt-2 h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, Math.round((week.sessionsDone / week.sessionTarget) * 100))}%` }} /></div><Link href="/learn/plan" className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Plan a session</Link></div>
          <div className="rounded-2xl border border-border p-4"><p className="text-sm text-text-secondary">Review due today</p><p className="mt-1 text-2xl font-bold">{week.reviewDue}</p><Link href="/learn/review" className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">{week.reviewDue > 0 ? "Start review" : "Nothing due"}</Link></div>
          <div className="rounded-2xl border border-border p-4"><p className="text-sm text-text-secondary">Method trial</p><p className="mt-1 font-semibold">{trial ? `${trial.method.name}: ${trial.sessionsRated} of ${trial.sessionsTarget} rated` : prefs.defaultMethod ? `Default: ${prefs.defaultMethod}` : "None yet"}</p><Link href="/learn/method" className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Pick a method</Link></div>
          <div className="rounded-2xl border border-border p-4"><p className="text-sm text-text-secondary">Setup</p><p className="mt-1 font-semibold">{setupDone} step(s) ticked</p><Link href="/learn/start" className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Start here</Link></div>
        </section>
      )}

      {d.courses.length === 0 ? (
        <p className="mt-6 max-w-prose text-text-secondary">You do not have access to any course yet. Access is granted by the Academy team during the pilot.</p>
      ) : (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          {/* 1 */}
          <NotebookPanel as="section" aria-labelledby="q1" variant="ruled" className="p-5 pl-12 sm:p-6 sm:pl-14">
            <p className={q}>1 · What am I becoming capable of?</p>
            <h2 id="q1" className="mt-2 text-lg font-medium">{d.path?.title ?? "Your path"}</h2>
            {d.path && (
              <>
                <p className="mt-2 text-sm text-text-secondary">{d.path.outcome}</p>
                <div className="mt-4"><ProgressRing value={d.path.completed} max={Math.max(1, d.path.total)} label="lessons completed on this path. Progress is a guide to where you are, not a measure of mastery." /></div>
                <ul className="mt-3 space-y-1 text-sm">
                  {d.path.courses.map((c) => <li key={c.slug}>{c.enrolled ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`/learn/courses/${c.slug}`}>{c.title}</Link> : c.title}: <span className="font-mono">{c.completed}/{c.total}</span>{c.optional ? " (optional)" : ""}{!c.enrolled ? ", no access yet" : ""}</li>)}
                </ul>
              </>
            )}
          </NotebookPanel>

          {/* 2 + 3 */}
          <NotebookPanel as="section" aria-labelledby="q2" variant="grid" className="border-accent/40 p-5 sm:p-6">
            <p className={q}>2 · What should I learn next? · 3 · What do I do this session?</p>
            {d.next ? (
              <>
                <h2 id="q2" className="mt-2 text-lg font-medium">{d.next.title}</h2>
                <p className="text-sm text-text-secondary">{d.next.moduleTitle} · about {d.next.estimatedMinutes} minutes (an estimate){d.next.hasAssessment ? " · includes a short quiz" : ""}</p>
                <p className="mt-3 text-sm font-medium">In this session you will:</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-secondary">{d.next.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
                <Button href={`/learn/courses/${d.next.courseSlug}/${d.next.lessonSlug}`} size="lg" className="mt-5 w-full sm:w-auto">{d.next.inProgress ? "Continue lesson" : "Start lesson"}</Button>
              </>
            ) : (<><h2 id="q2" className="mt-2 text-lg font-medium">Nothing is open right now</h2><p className="mt-2 text-sm text-text-secondary">Everything available is complete, or what is left is locked behind a prerequisite. Open your course roadmap to see why.</p></>)}
          </NotebookPanel>

          {/* 4 */}
          <NotebookPanel as="section" aria-labelledby="q4" variant="grid" className="p-5 sm:p-6">
            <p className={q}>4 · Have I understood it?</p>
            <h2 id="q4" className="mt-2 text-lg font-medium">Quiz evidence <span className="text-sm font-normal text-text-secondary">(separate from progress)</span></h2>
            {d.evidence.length === 0 ? <p className="mt-2 text-sm text-text-secondary">No quiz attempts yet. Completing lessons shows progress; quiz attempts show what you could recall and apply.</p> : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[22rem] text-left text-sm">
                  <caption className="sr-only">Latest quiz result per lesson, with the first attempt for comparison</caption>
                  <thead className="text-text-secondary"><tr><th scope="col" className="py-1 pr-3 font-medium">Lesson</th><th scope="col" className="py-1 pr-3 font-medium">First attempt</th><th scope="col" className="py-1 pr-3 font-medium">Latest</th><th scope="col" className="py-1 font-medium">Attempts</th></tr></thead>
                  <tbody>{d.evidence.map((e) => (
                    <tr key={e.lessonSlug} className="border-t border-border/60">
                      <th scope="row" className="py-2 pr-3 font-normal"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={`/learn/courses/${e.courseSlug}/${e.lessonSlug}#quiz`}>{e.title}</Link></th>
                      <td className="py-2 pr-3 font-mono">{e.first.percent}%<span className="sr-only">{e.first.passed ? " passed" : " not passed"}</span></td>
                      <td className="py-2 pr-3 font-mono">{e.latest.percent}% <span className="font-sans text-xs text-text-secondary">{e.latest.passed ? "passed" : "not passed"}</span></td>
                      <td className="py-2 font-mono">{e.attempts}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            )}
          </NotebookPanel>

          {/* 5 */}
          <NotebookPanel as="section" aria-labelledby="q5" variant="grid" className="p-5 sm:p-6">
            <p className={q}>5 · What should I revisit?</p>
            <h2 id="q5" className="mt-2 text-lg font-medium">Worth another look</h2>
            {d.revisit.length === 0 ? <p className="mt-2 text-sm text-text-secondary">Nothing yet. Lessons appear here when your latest quiz attempt did not pass, or when you missed questions on your first attempt.</p> : (
              <ul className="mt-3 space-y-3 text-sm">
                {d.revisit.map((r) => (
                  <li key={r.lessonSlug}>
                    <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href={`/learn/courses/${r.courseSlug}/${r.lessonSlug}${r.sectionRef ? `#${r.sectionRef}` : ""}`}>{r.title}</Link>
                    <p className="text-text-secondary">{r.reason === "latest_not_passed" ? "Your latest quiz attempt did not pass." : `You missed ${r.missed} question${r.missed === 1 ? "" : "s"} on your first attempt.`}</p>
                  </li>
                ))}
              </ul>
            )}
          </NotebookPanel>

          {d.capstone && (
            <NotebookPanel as="section" aria-labelledby="qc" variant="ruled" className="p-5 pl-12 sm:p-6 sm:pl-14 lg:col-span-2">
              <p className={q}>Capstone</p>
              <h2 id="qc" className="mt-2 text-lg font-medium">{d.capstone.title}</h2>
              {d.capstone.started && d.capstone.current ? (
                <p className="mt-2 text-sm text-text-secondary">Current milestone: <span className="text-text-primary">{d.capstone.current.stage}. {d.capstone.current.title}</span> ({STATUS[d.capstone.current.status]}). {d.capstone.accepted} of {d.capstone.total} milestones accepted.</p>
              ) : d.capstone.started ? <p className="mt-2 text-sm text-text-secondary">All {d.capstone.total} milestones are accepted.</p> : <p className="mt-2 text-sm text-text-secondary">You have not started your project yet. It runs alongside the lessons; no lesson depends on it.</p>}
              <Link href={`/learn/capstone/${d.capstone.slug}`} className="mt-3 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">{d.capstone.started ? "Open capstone" : "Start your capstone"}</Link>
            </NotebookPanel>
          )}
        </div>
      )}

      {d.courses.length > 0 && (
        <section aria-labelledby="courses-h" className="mt-12">
          <h2 id="courses-h" className="text-h3 font-medium">Your courses</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {d.courses.map((c) => (
              <li key={c.slug} className="rounded-xl border border-border bg-surface-1 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-medium"><Link href={`/learn/courses/${c.slug}`} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">{c.title}</Link></h3>
                  <StateBadge state={c.state} />
                </div>
                <p className="mt-2 text-sm text-text-secondary">{c.summary}</p>
                <div className="mt-3"><ProgressRing value={c.progress.completed} max={Math.max(1, c.progress.total)} size={36} label="lessons completed" /></div>
                <div className="mt-3"><DraftBanner reviewStatus={c.reviewStatus} /></div>
                <Link href={`/learn/courses/${c.slug}`} className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Open the roadmap</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
