import Link from "next/link";
import { GoalPicker } from "@/features/learn/dashboard/goal-picker";
import { loadJourney } from "@/features/learn/dashboard/journey";
import { ProfileTip } from "@/features/learn/dashboard/profile-tip";
import { ReviewCard } from "@/features/learn/dashboard/review-card";
import { DashboardTabs } from "@/features/learn/dashboard/tabs";
import { WeekGoal, WindowLine } from "@/features/learn/dashboard/week";
import { apiGet } from "@/features/learn/session";
import type { MapLesson, ReviewItem } from "@/features/study/types";
import { CheckIcon } from "@/components/ui/icons";

export const metadata = { title: "Today", robots: { index: false } };
export const dynamic = "force-dynamic";

const cta = "inline-flex min-h-11 items-center rounded-md bg-accent px-[18px] py-3 font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ghost = "inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-[18px] py-3 font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const mono = "font-mono text-[0.6875rem] tracking-[0.08em]";
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-GB", { weekday: "short", timeZone: "Africa/Nairobi" }).toUpperCase() : "");

/**
 * Today (journey v2): ONE next step, the module it belongs to with each lesson's real state, the week, and the tools that
 * open as the learner goes. No menu of choices and no stale checklist: every row comes from the learner's path map.
 */
export default async function Today() {
  const j = await loadJourney("/learn");
  const { d, prefs, week, ov, unlocks, current, nextLesson, step, course } = j;
  const review = unlocks.review.open ? await apiGet<{ items: ReviewItem[]; total: number }>("/academy/me/review") : null;
  const lessonHref = (l: Pick<MapLesson, "slug">) => `/learn/courses/${course?.slug ?? week?.next?.courseSlug}/${l.slug}`;

  const rowState = (l: MapLesson, i: number, ls: MapLesson[]) => {
    if (l.state === "completed") return { tag: "DONE", sub: "", on: false, link: true };
    if (l.id === nextLesson?.id) return { tag: "NOW", sub: "", on: true, link: true };
    if (l.state === "locked") return { tag: "", sub: `Opens after ${ls[i - 1]?.code ?? ls[i - 1]?.title ?? "the lesson before"}`, on: false, link: false };
    return { tag: "OPEN", sub: "", on: false, link: true };
  };

  return (
    <main id="main-content" tabIndex={-1} className="fx-page gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-xs text-fx-subtle">{j.dateLabel}</p>
          <h1 className="fx-title">
            {j.isNew ? `Karibu, ${j.first}.` : `Habari, ${j.first}.`} <span className="font-normal italic text-accent">{j.isNew ? "Your first step is below." : "One step today."}</span>
          </h1>
        </div>
        {j.goal && <p className="text-sm text-fx-muted" data-testid="learning-goal">Your goal: <span className="text-text-primary">{j.goal}</span></p>}
        {week?.nextWindow && <WindowLine next={week.nextWindow} />}
      </div>
      <DashboardTabs active="today" journalLocked={!unlocks.journal.open} />
      {j.userId && <ProfileTip userId={j.userId} />}

      {week?.welcomeBack && (
        <p className="rounded-lg border border-accent/40 bg-accent/[0.05] p-4 text-sm text-fx-muted">Welcome back. {week.welcomeBack.lastLesson ? <>You were last on <strong className="text-text-primary">{week.welcomeBack.lastLesson.title}</strong>. </> : null}One easy way back in: a {week.welcomeBack.suggestedSession.minutes}-minute session.</p>
      )}

      {d.courses.length === 0 ? (
        <p className="max-w-prose text-text-secondary">You do not have access to any course yet. Access is granted by the Academy team during the pilot.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4">
            <section aria-labelledby="next-h" className="flex min-w-0 flex-[2_1_420px] flex-col gap-4 rounded-xl border border-[#2F3B10] bg-[#0B0E05] p-6">
              <div className={`flex flex-wrap justify-between gap-2 ${mono}`}>
                <span className="text-accent">YOUR NEXT STEP</span>
                {current && step > 0 && <span className="text-fx-subtle">{current.number ? `MODULE ${current.number} · ` : ""}STEP {step} OF {current.total}</span>}
              </div>
              {week?.next ? (
                <>
                  <div className="flex flex-col gap-2">
                    <h2 id="next-h" className="text-[1.5rem] font-semibold tracking-tight">{week.next.title}</h2>
                    <p className="max-w-prose text-[0.9375rem] text-fx-muted">
                      {nextLesson?.outcomes[0] ? `${nextLesson.outcomes[0].replace(/\.$/, "")}. ` : ""}About {nextLesson?.estimatedMinutes ?? d.next?.estimatedMinutes ?? prefs.focusMinutes} minutes{d.next?.hasAssessment ? ", with a short check at the end" : ""}.
                    </p>
                    {ov?.lastFuzzyLine && unlocks.journal.open && <p className="hand text-[1.375rem] text-fx-muted">your last journal line: “{ov.lastFuzzyLine}”</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href="/learn/plan" className={cta}>Start a {prefs.focusMinutes}-min session</Link>
                    <Link href={`/learn/courses/${week.next.courseSlug}/${week.next.lessonSlug}`} className={ghost}>Read without a timer</Link>
                  </div>
                </>
              ) : (
                <>
                  <h2 id="next-h" className="text-xl font-semibold">Nothing is open right now</h2>
                  <p className="text-sm text-fx-muted">Everything available is complete, or what is left is waiting on a lesson before it. Open the roadmap to see why.</p>
                  <div><Link href="/learn/map" className={ghost}>Open the roadmap</Link></div>
                </>
              )}
            </section>
            <section aria-labelledby="goal-h" className="fx-card flex min-w-0 flex-[1_1_240px] flex-col gap-3.5">
              <h2 id="goal-h" className={`${mono} font-medium text-fx-subtle`}>THIS WEEK</h2>
              <WeekGoal done={week?.sessionsDone ?? 0} target={week ? week.sessionTarget : prefs.weeklySessionTarget} />
              {j.isNew && <GoalPicker initial={week?.sessionTarget ?? prefs.weeklySessionTarget} />}
            </section>
          </div>

          {review && review.ok && review.data.total > 0 && <ReviewCard items={review.data.items} total={review.data.total} />}

          {current && (
            <section aria-labelledby="module-h" className="fx-card flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="module-h" className="text-base font-semibold">{current.number ? `Module ${current.number} · ` : ""}{current.title}</h2>
                <span className={`${mono} text-fx-subtle`}>{current.completed} OF {current.total} DONE</span>
              </div>
              <ol className="flex flex-col gap-2">
                {current.lessons.map((l, i, ls) => {
                  const s = rowState(l, i, ls);
                  const body = (
                    <>
                      <span aria-hidden="true" className={`inline-flex size-6 flex-none items-center justify-center rounded-full border-[1.5px] text-xs font-bold ${l.state === "completed" ? "border-[#7A9620] bg-[#7A9620] text-canvas" : s.on ? "border-accent text-accent" : "border-neutral-4 text-fx-subtle"}`}>{l.state === "completed" ? <CheckIcon size={12} /> : i + 1}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`text-[0.9375rem] ${s.on ? "font-semibold" : l.state === "locked" ? "text-fx-subtle" : ""}`}>{l.code ? `${l.code} ` : ""}{l.title}</span>
                        {s.sub && <span className="text-xs text-fx-subtle">{s.sub}</span>}
                      </span>
                      {s.tag && <span className={`${mono} ${s.on ? "text-accent" : "text-fx-subtle"}`}>{s.tag}</span>}
                    </>
                  );
                  return (
                    <li key={l.id}>
                      {s.link
                        ? <Link href={lessonHref(l)} aria-current={s.on ? "step" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg border p-3 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${s.on ? "border-accent/60 bg-accent/[0.04]" : "border-border hover:border-neutral-4"}`}>{body}</Link>
                        : <div className="flex min-h-11 items-center gap-3 rounded-lg border border-dashed border-border p-3">{body}<span className="sr-only">, locked</span></div>}
                    </li>
                  );
                })}
              </ol>
              <Link href="/learn/progress" className="inline-flex min-h-11 items-center self-start text-sm text-accent underline-offset-4 hover:underline">See the whole path</Link>
            </section>
          )}

          <section aria-labelledby="opens-h" className="fx-card flex flex-col gap-3">
            <h2 id="opens-h" className={`${mono} font-medium text-fx-subtle`}>OPENS AS YOU GO</h2>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
              {[
                { name: "Journal", s: unlocks.journal, href: "/learn/journal", text: "Your private notes after each session." },
                { name: "Review", s: unlocks.review, href: "/learn/review", text: "Questions you missed come back on a schedule." },
                { name: "Method trial", s: unlocks.method, href: "/learn/method", text: "Compare how you study once there is something to compare." },
              ].map((t) => {
                const left = t.s.need - t.s.have;
                return (
                  <li key={t.name} className="flex flex-col gap-1 rounded-lg border border-border p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      {t.s.open ? <Link href={t.href} className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold underline-offset-4 hover:underline">{t.name}</Link> : <span className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-fx-muted">{t.name}</span>}
                      <span className={`${mono} ${t.s.open ? "text-accent" : "text-fx-subtle"}`}>{t.s.open ? "OPEN" : t.s.need > 1 ? `${left} MORE` : "LOCKED"}</span>
                    </div>
                    <span className="text-[0.8125rem] text-fx-muted">{t.s.open ? t.text : `${t.s.opensWhen}.`}</span>
                  </li>
                );
              })}
              <li className="flex flex-col gap-1 rounded-lg border border-border p-3.5">
                <div className="flex items-baseline justify-between gap-2"><span className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-fx-muted">Capstone and portfolio</span><span className={`${mono} text-fx-subtle`}>MODULE 06</span></div>
                <span className="text-[0.8125rem] text-fx-muted">The focus of module 06. Lessons before it link optional capstone milestones.</span>
              </li>
            </ul>
            {ov && ov.journal.length > 0 && unlocks.journal.open && <p className="text-xs text-fx-subtle">Last journal entry: {when(ov.journal[0]?.createdAt)}</p>}
          </section>
        </>
      )}
    </main>
  );
}
