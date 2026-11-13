import Link from "next/link";
import { redirect } from "next/navigation";
import { GoalPicker, SetupChecklist } from "@/features/learn/dashboard/setup-and-goal";
import { ReviewCard } from "@/features/learn/dashboard/review-card";
import { ProfileTip } from "@/features/learn/dashboard/profile-tip";
import { groupModules } from "@/features/learn/modules";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import type { Overview, PathMap, Prefs, Profile, ReviewItem, Week } from "@/features/study/types";

export const metadata = { title: "Dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

const card = "fx-card";
const mono = "font-mono text-xs text-fx-subtle";
const cta = "inline-flex min-h-11 items-center rounded-md bg-accent px-[18px] py-3 font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
/** "3 of 5 sessions" with a target, "3 sessions this week" without one (ADR-0024). More than 14 sessions shows a bar, not 28 cells. */
function WeekGoal({ done, target }: { done: number; target: number | null }) {
  if (target === null) {
    return (
      <>
        <div className="flex items-baseline gap-2"><span className="font-mono text-[2.75rem] leading-none">{done}</span><span className="text-fx-muted">{done === 1 ? "session" : "sessions"} this week</span></div>
        <p className="text-[0.8125rem] text-fx-muted">No weekly target. Each session counts. You can set a target in your profile.</p>
      </>
    );
  }
  return (
    <>
      <div className="flex items-baseline gap-2"><span className="font-mono text-[2.75rem] leading-none">{done}</span><span className="text-fx-muted">of {target} sessions</span></div>
      {target <= 14 ? (
        <div aria-hidden="true" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${target}, minmax(0, 1fr))` }}>
          {Array.from({ length: target }, (_, k) => <div key={k} className={`h-2 rounded ${k < done ? "bg-accent" : "bg-neutral-4"}`} />)}
        </div>
      ) : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-neutral-4"><div className="h-full bg-accent" style={{ width: `${Math.min(100, Math.round((done / target) * 100))}%` }} /></div>
      )}
      <p className="text-[0.8125rem] text-fx-muted">{done >= target ? "Goal reached. Anything more is a bonus." : target - done === 1 ? "One more and the week is done." : "Each session counts, whatever the number."}</p>
    </>
  );
}

/** One quiet line from the learner's own study windows. No line without windows; never a nag (ADR-0024). */
function WindowLine({ next }: { next: NonNullable<Week["nextWindow"]> }) {
  const day = FULL_DAYS[next.weekday]!.slice(0, 3);
  return (
    <p className="text-sm text-fx-muted" data-testid="next-window">
      {next.now ? <>Now: your study window until <span className="font-mono text-text-primary">{next.end}</span>.</> : <>Next study window: <span className="font-mono text-text-primary">{day} {next.start}–{next.end}</span></>}
      {" "}<Link href="/learn/plan" className="ml-1 inline-flex min-h-11 items-center text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Start now</Link>
    </p>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Dashboard board. Every number is the signed-in learner's own; a learner with no activity sees the day-one layout. */
export default async function LearnDashboard() {
  const d = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn") as Dashboard;
  const prefs = unwrap(await apiGet<Prefs>("/academy/me/preferences"), "/learn") as Prefs;
  if (!prefs.onboardingCompleted) redirect("/learn/welcome");
  const [me, profileRes] = await Promise.all([apiGet<{ user: { id: string; displayName: string } | null }>("/auth/me"), apiGet<Profile>("/academy/me/profile")]);
  const [weekRes, overviewRes, reviewRes, setupRes, mapRes] = await Promise.all([
    apiGet<Week>("/academy/me/week"), apiGet<Overview>("/academy/me/overview"),
    apiGet<{ items: ReviewItem[]; total: number }>("/academy/me/review"), apiGet<{ done: string[] }>("/academy/me/setup-progress"),
    d.path ? apiGet<PathMap>(`/academy/me/paths/${d.path.slug}/map`) : Promise.resolve(null),
  ]);
  const week = weekRes.ok ? weekRes.data : null;
  const ov = overviewRes.ok ? overviewRes.data : null;
  const review = reviewRes.ok ? reviewRes.data : { items: [], total: 0 };
  const setupDone = setupRes.ok ? setupRes.data.done : [];
  const map = mapRes?.ok ? mapRes.data : null;

  const first = (me.ok ? me.data.user?.displayName : "")?.split(/\s+/)[0] || "there";
  const now = ov ? new Date(ov.today) : new Date();
  const dateLabel = `${now.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Africa/Nairobi" })} · ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}`.toUpperCase();
  const isNew = !ov || (ov.sessionsCompleted === 0 && ov.lessonsDone === 0);

  const course = map?.courses.find((c) => c.enrolled && !c.optional && c.lessons.length > 0) ?? map?.courses.find((c) => c.enrolled && c.lessons.length > 0);
  const modules = course ? groupModules(course.lessons) : [];
  const nextLesson = week?.next ? course?.lessons.find((l) => l.id === week.next!.lessonId) : undefined;
  const nextModule = nextLesson ? modules.find((m) => m.lessons.some((l) => l.id === nextLesson.id)) : undefined;
  const lessonIdx = nextModule && nextLesson ? nextModule.lessons.findIndex((l) => l.id === nextLesson.id) : -1;
  const upNext = course && nextLesson ? course.lessons.slice(course.lessons.indexOf(nextLesson) + 1).filter((l) => l.state !== "completed").slice(0, 3) : [];

  return (
    <main id="main-content" tabIndex={-1} className="fx-page gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className={mono}>{dateLabel}</p>
          <h1 className="fx-title">
            {isNew ? `Karibu, ${first}.` : `Habari, ${first}.`} <span className="font-normal italic text-accent">{isNew ? "Let’s set up your workbench." : "One session today?"}</span>
          </h1>
        </div>
      {profileRes.ok && profileRes.data.learningGoal && <p className="text-sm text-fx-muted" data-testid="learning-goal">Your goal: <span className="text-text-primary">{profileRes.data.learningGoal}</span></p>}
      {week?.nextWindow && <WindowLine next={week.nextWindow} />}
      {me.ok && me.data.user && <ProfileTip userId={me.data.user.id} />}
      </div>

      {week?.welcomeBack && (
        <p className="rounded-lg border border-accent/40 bg-accent/[0.05] p-4 text-sm text-fx-muted">Welcome back. {week.welcomeBack.lastLesson ? <>You were last on <strong className="text-text-primary">{week.welcomeBack.lastLesson.title}</strong>. </> : null}One easy way back in: a {week.welcomeBack.suggestedSession.minutes}-minute session.</p>
      )}

      {d.courses.length === 0 ? (
        <p className="max-w-prose text-text-secondary">You do not have access to any course yet. Access is granted by the Academy team during the pilot.</p>
      ) : isNew ? (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="setup-h" className="flex flex-col gap-[18px] rounded-xl border border-[#2F3B10] bg-[#0B0E05] p-6">
            <SetupChecklist done={setupDone} firstSessionDone={false} />
            <GoalPicker initial={week?.sessionTarget ?? prefs.weeklySessionTarget} />
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/learn/plan" className={cta}>Start your first {prefs.focusMinutes}-min session</Link>
              <Link href="/learn/session/new" className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-[18px] py-3 font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Start my own session</Link>
              <span className="text-[0.8125rem] text-fx-subtle">You can do the setup later. Lesson 1.1 needs only a browser.</span>
            </div>
          </section>
          <section aria-labelledby="how-h" className={`${card} flex flex-col gap-4`}>
            <h2 id="how-h" className="text-lg font-semibold">How every session works</h2>
            <ol className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
              {[["1 PLAN", "One goal, one method, one block."], ["2 FOCUS", "Timer on, notes in the margin."], ["3 CHECK", "Questions with a hint before the answer."], ["4 REFLECT", "A journal line for next time."]].map(([h, t]) => (
                <li key={h} className="flex flex-col gap-1 rounded-lg border border-border p-3.5"><span className="font-mono text-xs text-accent">{h}</span><span className="text-[0.8125rem] text-fx-muted">{t}</span></li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="journal-empty-h" className="flex flex-col gap-1.5 rounded-xl border border-dashed border-neutral-4 p-6">
            <h2 id="journal-empty-h" className="text-base font-semibold">Journal</h2>
            <p className="text-sm text-fx-muted">No entries yet. You&rsquo;ll write your first one at the end of your first session, and it will open your next plan.</p>
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Compact order: continue, review, weekly goal, then the rest. From medium up the two cards share a row. */}
          <div className="contents medium:flex medium:flex-wrap medium:gap-4">
            <section aria-labelledby="continue-h" className="order-1 medium:order-none flex min-w-0 flex-[2_1_420px] flex-col gap-4 rounded-xl border border-[#2F3B10] bg-[#0B0E05] p-6">
              <div className="flex flex-wrap justify-between gap-2 font-mono text-[0.6875rem] tracking-[0.08em]">
                <span className="text-accent">PICK UP WHERE YOU LEFT OFF</span>
                {nextModule && lessonIdx >= 0 && <span className="text-fx-subtle">{nextModule.number ? `MODULE ${nextModule.number} · ` : ""}LESSON {lessonIdx + 1} OF {nextModule.total}</span>}
              </div>
              {week?.next ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <h2 id="continue-h" className="text-[1.375rem] font-semibold tracking-tight">{week.next.code ? `${week.next.code} ` : ""}{week.next.title}</h2>
                    {ov?.lastFuzzyLine && <p className="hand text-[1.375rem] text-fx-muted">your last journal line: “{ov.lastFuzzyLine}”</p>}
                  </div>
                  {nextModule && <div role="progressbar" aria-label={`${nextModule.title} progress`} aria-valuenow={Math.round((nextModule.completed / nextModule.total) * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-sm bg-border"><div className="h-full bg-accent" style={{ width: `${(nextModule.completed / nextModule.total) * 100}%` }} /></div>}
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href="/learn/plan" className={cta}>Start a {prefs.focusMinutes}-min session</Link>
                    <Link href="/learn/session/new" className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-[18px] py-3 font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Start my own session</Link>
                    {ov?.lastMethod && <span className="text-[0.8125rem] text-fx-subtle">Last time: {ov.lastMethod.toLowerCase()}</span>}
                  </div>
                </>
              ) : <><h2 id="continue-h" className="text-xl font-semibold">Nothing is open right now</h2><p className="text-sm text-fx-muted">Everything available is complete, or what is left is locked behind a prerequisite. Open the roadmap to see why.</p></>}
            </section>
            <section aria-labelledby="goal-h" className={`${card} order-3 medium:order-none flex min-w-0 flex-[1_1_240px] flex-col gap-3.5`}>
              <h2 id="goal-h" className="font-mono text-[0.6875rem] font-medium tracking-[0.08em] text-fx-subtle">THIS WEEK’S GOAL</h2>
              <WeekGoal done={week?.sessionsDone ?? 0} target={week ? week.sessionTarget : prefs.weeklySessionTarget} />
            </section>
          </div>

          <div className="order-2 medium:order-none"><ReviewCard items={review.items} total={review.total} /></div>

          {ov && (
            <section aria-labelledby="stats-h" className="order-4 medium:order-none">
              <h2 id="stats-h" className="sr-only">Your numbers</h2>
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-px overflow-hidden rounded-xl border border-border bg-border">
                {[
                  { label: "Focus this week", value: `${ov.focus.total} min`, sub: `${week?.sessionsDone ?? 0} session${week?.sessionsDone === 1 ? "" : "s"}` },
                  { label: "Days studied this week", value: `${ov.focus.daysStudied} of 7`, sub: "Monday to Sunday" },
                  { label: "First-try answers", value: ov.firstTry.total ? `${Math.round((ov.firstTry.right / ov.firstTry.total) * 100)}%` : "—", sub: ov.firstTry.total ? `${ov.firstTry.right} of ${ov.firstTry.total}, all time` : "no quizzes yet" },
                  { label: "Lessons done", value: String(ov.lessonsDone), sub: "on your path" },
                ].map((s) => (
                  <li key={s.label} className="flex flex-col gap-1.5 bg-black p-5"><span className="text-xs text-fx-muted">{s.label}</span><span className="font-mono text-[1.75rem] tracking-tight">{s.value}</span><span className="text-xs text-fx-subtle">{s.sub}</span></li>
                ))}
              </ul>
            </section>
          )}

          <div className="order-4 medium:order-none flex flex-wrap gap-4">
            {ov && (
              <section aria-labelledby="focus-h" className={`${card} flex min-w-0 flex-[3_1_400px] flex-col gap-[18px]`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="focus-h" className="text-base font-semibold">Focus minutes</h2><span className={mono}>{ov.focus.total} MIN · THIS WEEK</span></div>
                <div role="img" aria-label={`Focus minutes by day: ${ov.focus.minutes.map((m, k) => `${FULL_DAYS[k]} ${k > ov.focus.todayIndex ? "not yet" : m}`).join(", ")}`} className="grid h-[180px] grid-cols-7 items-end gap-2.5 border-b border-neutral-4">
                  {ov.focus.minutes.map((m, k) => {
                    const future = k > ov.focus.todayIndex;
                    return (
                      <div key={k} className="flex h-full flex-col items-center justify-end gap-1.5">
                        <span className="font-mono text-[0.6875rem] text-fx-muted">{future ? "—" : m}</span>
                        <div className={`w-full max-w-9 rounded-t ${future ? "bg-transparent" : m === 0 ? "bg-neutral-4" : k === ov.focus.todayIndex ? "bg-accent" : "bg-[#7A9620]"}`} style={{ height: Math.max(2, Math.round(Math.min(m / 60, 1) * 140)) }} />
                      </div>
                    );
                  })}
                </div>
                <div aria-hidden="true" className="grid grid-cols-7 gap-2.5">{DAYS.map((n, k) => <span key={n} className={`text-center text-xs ${k === ov.focus.todayIndex ? "text-accent" : "text-fx-subtle"}`}>{k === ov.focus.todayIndex ? "Today" : n}</span>)}</div>
              </section>
            )}
            {modules.length > 0 && (
              <section aria-labelledby="path-h" className={`${card} flex min-w-0 flex-[2_1_300px] flex-col gap-3.5`}>
                <div className="flex items-baseline justify-between"><h2 id="path-h" className="text-base font-semibold">Pilot path</h2><Link href="/learn/map" className="inline-flex min-h-11 items-center text-[0.8125rem] text-accent">Open roadmap</Link></div>
                <ul className="flex flex-col gap-3.5">
                  {modules.map((m) => (
                    <li key={m.key} className="flex flex-col gap-1.5">
                      <div className="flex justify-between gap-2 text-[0.8125rem]"><span className={m.status === "done" ? "text-fx-muted" : m.status === "current" ? "font-semibold" : "text-fx-subtle"}>{m.number ? `${m.number} ` : ""}{m.title}</span><span className="font-mono text-[0.6875rem] text-fx-subtle">{m.label}</span></div>
                      <div aria-hidden="true" className="h-[3px] overflow-hidden rounded-sm bg-border"><div className={`h-full ${m.status === "done" ? "bg-[#7A9620]" : "bg-accent"}`} style={{ width: `${(m.completed / m.total) * 100}%` }} /></div>
                    </li>
                  ))}
                  {d.capstone && <li className="flex justify-between gap-2 text-[0.8125rem]"><Link href={`/learn/capstone/${d.capstone.slug}`} className="inline-flex min-h-11 items-center underline underline-offset-4">Capstone: {d.capstone.title}</Link><span className="font-mono text-[0.6875rem] text-fx-subtle">{d.capstone.accepted}/{d.capstone.total}</span></li>}
                </ul>
              </section>
            )}
          </div>

          <div className="order-4 medium:order-none flex flex-wrap gap-4">
            <section id="trial" aria-labelledby="trial-h" className={`${card} flex min-w-0 flex-[1_1_360px] scroll-mt-4 flex-col gap-4`}>
              <div className="flex flex-col gap-1"><h2 id="trial-h" className="text-base font-semibold">Which method works for you?</h2><span className="text-[0.8125rem] text-fx-muted">First-try quiz answers by how you studied. Your data, not a rule.</span></div>
              {ov && ov.methods.length > 0 ? (
                <>
                  <ul className="flex flex-col gap-3.5">
                    {ov.methods.map((m) => (
                      <li key={m.slug} className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{m.name}</span><span className="font-mono text-xs text-fx-muted">{m.total ? `${m.right}/${m.total}` : "no quiz"} · {m.sessions} {m.sessions === 1 ? "session" : "sessions"}</span></div>
                        <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-border"><div className="h-full" style={{ width: `${m.total ? Math.round((m.right / m.total) * 100) : 0}%`, background: m.sessions < 2 ? "repeating-linear-gradient(45deg, #C6F115 0, #C6F115 4px, #4A5C12 4px, #4A5C12 8px)" : "#C6F115" }} /></div>
                      </li>
                    ))}
                  </ul>
                  {ov.methods.some((m) => m.sessions < 2) && <p className="border-t border-border pt-3.5 text-[0.8125rem] leading-normal text-fx-muted">Too early to call: {ov.methods.filter((m) => m.sessions < 2).map((m) => <strong key={m.slug} className="text-text-primary">{m.name.toLowerCase()} </strong>)}{ov.methods.filter((m) => m.sessions < 2).length === 1 ? "has one session" : "have under two sessions"}. Striped bars have too few sessions to compare. Two sessions per method and it starts to mean something.</p>}
                </>
              ) : <p className="text-sm text-fx-muted">No method data yet. Pick a method in the plan step of a session; after two sessions each, you can compare them here.</p>}
              <Link href="/learn/method" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Method trials</Link>
            </section>

            <section id="journal" aria-labelledby="journal-h" className="min-w-0 flex-[1_1_360px] scroll-mt-4">
              <div className="paper paper-ruled paper-margin h-full py-5 pr-6">
                <div className="flex items-center justify-between"><h2 id="journal-h" className="hand text-3xl font-bold">Journal</h2><span className="font-mono text-[0.6875rem]" style={{ color: "var(--ink-soft)" }}>LAST 3</span></div>
                {ov && ov.journal.length > 0 ? (
                  <ul>{ov.journal.map((j) => (
                    <li key={j.id}>
                      <p className="font-mono text-[0.6875rem]" style={{ color: "var(--ink-soft)" }}>{new Date(j.createdAt).toLocaleDateString("en-GB", { weekday: "short", timeZone: "Africa/Nairobi" }).toUpperCase()}{j.lesson ? ` · LESSON ${j.lesson.code ?? j.lesson.title}` : ""}</p>
                      <p className="hand text-[1.4375rem]">{j.text}</p>
                    </li>
                  ))}</ul>
                ) : <p className="text-sm" style={{ color: "var(--ink-soft)" }}>No entries yet.</p>}
                <Link href="/learn/journal" className="mt-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Open the journal</Link>
              </div>
            </section>
          </div>

          {upNext.length > 0 && (
            <section aria-labelledby="next-h" className={`${card} flex flex-col gap-3.5`}>
              <h2 id="next-h" className="text-base font-semibold">Up next{nextModule ? ` in module ${nextModule.number ?? ""}`.trimEnd() : ""}</h2>
              <ol className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
                {upNext.map((u) => (
                  <li key={u.id} className="flex flex-col gap-1.5 rounded-lg border border-neutral-4 p-4"><span className="font-mono text-[0.6875rem] text-fx-subtle">{u.code ?? ""}</span><span className="text-[0.9375rem] font-medium">{u.title}</span><span className="text-xs text-fx-subtle">about {u.estimatedMinutes} min</span></li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
