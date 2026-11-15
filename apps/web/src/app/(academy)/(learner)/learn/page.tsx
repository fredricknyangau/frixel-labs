import Link from "next/link";
import { GoalPicker } from "@/features/learn/dashboard/goal-picker";
import { loadJourney } from "@/features/learn/dashboard/journey";
import { ReviewCard } from "@/features/learn/dashboard/review-card";
import { DashboardHeader } from "@/features/learn/dashboard/header";
import { WeekGoal } from "@/features/learn/dashboard/week";
import { apiGet } from "@/features/learn/session";
import type { MapLesson, ReviewItem } from "@/features/study/types";
import { CheckIcon } from "@/components/ui/icons";
import { StateBadge, type Status } from "@/features/learn/state-badge";
import { buttonClass } from "@/components/ui/button";
import { paths, routes } from "@/lib/routes";

export const metadata = { title: "Today", robots: { index: false } };
export const dynamic = "force-dynamic";

const cta = `${buttonClass({ shape: "md" })} no-underline`;
const ghost = `${buttonClass({ shape: "md", variant: "outline" })} no-underline`;
const mono = "fx-mono-label";

/**
 * Today (journey v2): ONE next step, the module it belongs to with each lesson's real state, the week, and the tools that
 * open as the learner goes. No menu of choices and no stale checklist: every row comes from the learner's path map.
 */
export default async function Today() {
  const j = await loadJourney(paths.learn());
  const { d, prefs, week, ov, unlocks, current, nextLesson, step, course } = j;
  const review = unlocks.review.open ? await apiGet<{ items: ReviewItem[]; total: number }>("/academy/me/review") : null;
  const lessonHref = (l: Pick<MapLesson, "slug">) => routes.lessonHref(course?.slug ?? week?.next?.courseSlug ?? "", l.slug);

  const rowState = (l: MapLesson, i: number, ls: MapLesson[]) => {
    if (l.state === "completed") return { state: "completed" as Status, sub: "", on: false, link: true };
    if (l.id === nextLesson?.id) return { state: "now" as Status, sub: "", on: true, link: true };
    if (l.state === "locked") return { state: "locked" as Status, sub: `Opens after ${ls[i - 1]?.code ?? ls[i - 1]?.title ?? "the lesson before"}`, on: false, link: false };
    return { state: "open" as Status, sub: "", on: false, link: true };
  };

  // Only tools that are still closed; the section disappears once all three are open.
  const toolList = [
        { name: "Journal", s: unlocks.journal, href: routes.journalHref(), text: "Your private notes after each session." },
        { name: "Review", s: unlocks.review, href: routes.reviewHref(), text: "Questions you missed come back on a schedule." },
        { name: "Method trial", s: unlocks.method, href: routes.methodHref(), text: "Compare how you study once there is something to compare." },
  ].filter((t) => !t.s.open);

  return (
    <main id="main-content" tabIndex={-1} className="fx-page gap-6">
      <DashboardHeader h={j} active="today" journalLocked={!unlocks.journal.open} tagline={j.isNew ? "Your first step is below." : "One step today."} />

      {week?.welcomeBack && (
        <p className="rounded-lg border border-accent/40 bg-accent/[0.05] p-4 text-sm text-text-secondary">Welcome back. {week.welcomeBack.lastLesson ? <>You were last on <strong className="text-text-primary">{week.welcomeBack.lastLesson.title}</strong>. </> : null}One easy way back in: a {week.welcomeBack.suggestedSession.minutes}-minute session.</p>
      )}

      {d.courses.length === 0 ? (
        <p className="max-w-prose text-text-secondary">You do not have access to any course yet. Access is granted by the Academy team during the pilot.</p>
      ) : (
        <>
          <div className="contents medium:flex medium:flex-wrap medium:gap-4">
            <section aria-labelledby="next-h" className="order-1 medium:order-none flex min-w-0 flex-[2_1_420px] flex-col gap-4 rounded-xl border border-accent-edge bg-accent-wash p-6">
              <div className={`flex flex-wrap justify-between gap-2 ${mono}`}>
                <span className="text-accent">YOUR NEXT STEP</span>
                {current && step > 0 && <span className="text-fx-subtle">{current.number ? `MODULE ${current.number} · ` : ""}STEP {step} OF {current.total}</span>}
              </div>
              {week?.next ? (
                <>
                  <div className="flex flex-col gap-2">
                    <h2 id="next-h" className="text-[1.5rem] font-semibold tracking-tight">{week.next.title}</h2>
                    <p className="max-w-prose text-[0.9375rem] text-text-secondary">
                      {nextLesson?.outcomes[0] ? `${nextLesson.outcomes[0].replace(/\.$/, "")}. ` : ""}About {nextLesson?.estimatedMinutes ?? d.next?.estimatedMinutes ?? prefs.focusMinutes} minutes{d.next?.hasAssessment ? ", with a short check at the end" : ""}.
                    </p>
                    {ov?.lastFuzzyLine && unlocks.journal.open && <p className="hand text-[1.375rem] text-text-secondary">your last journal line: “{ov.lastFuzzyLine}”</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={routes.studyHref()} className={cta}>Start a {prefs.focusMinutes}-min session</Link>
                    <Link href={routes.lessonHref(week.next.courseSlug, week.next.lessonSlug)} className={ghost}>Read without a timer</Link>
                  </div>
                </>
              ) : (
                <>
                  <h2 id="next-h" className="text-xl font-semibold">Nothing is open right now</h2>
                  <p className="text-sm text-text-secondary">Everything available is complete, or what is left is waiting on a lesson before it. Open the roadmap to see why.</p>
                  <div><Link href={routes.mapHref()} className={ghost}>Open the roadmap</Link></div>
                </>
              )}
            </section>
            <section aria-labelledby="goal-h" className="fx-card order-3 medium:order-none flex min-w-0 flex-[1_1_240px] flex-col gap-3.5">
              <h2 id="goal-h" className={`${mono} font-medium text-fx-subtle`}>THIS WEEK</h2>
              <WeekGoal done={week?.sessionsDone ?? 0} target={week ? week.sessionTarget : prefs.weeklySessionTarget} />
              {j.isNew && <GoalPicker initial={week?.sessionTarget ?? prefs.weeklySessionTarget} />}
            </section>
          </div>

          {review && review.ok && review.data.total > 0 && <div className="order-4 medium:order-none"><ReviewCard items={review.data.items} total={review.data.total} /></div>}

          {current && (
            <section aria-labelledby="module-h" className="fx-card order-2 medium:order-none flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="module-h" className="text-base font-semibold">{current.number ? `Module ${current.number} · ` : ""}{current.title}</h2>
                <span className={`${mono} text-fx-subtle`}>{current.completed} OF {current.total} DONE</span>
              </div>
              <ol className="flex flex-col gap-2">
                {current.lessons.map((l, i, ls) => {
                  const s = rowState(l, i, ls);
                  const body = (
                    <>
                      <span aria-hidden="true" className={`inline-flex size-6 flex-none items-center justify-center rounded-full border-[1.5px] text-xs font-bold ${l.state === "completed" ? "border-accent-dim bg-accent-dim text-canvas" : s.on ? "border-accent text-accent" : "border-neutral-4 text-fx-subtle"}`}>{l.state === "completed" ? <CheckIcon size={12} /> : i + 1}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`text-[0.9375rem] ${s.on ? "font-semibold" : l.state === "locked" ? "text-fx-subtle" : ""}`}>{l.code ? `${l.code} ` : ""}{l.title}</span>
                        {s.sub && <span className="text-xs text-fx-subtle">{s.sub}</span>}
                      </span>
                      <StateBadge state={s.state} />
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
              <Link href={routes.progressHref()} className="inline-flex min-h-11 items-center self-start text-sm text-accent underline-offset-4 hover:underline">See the whole path</Link>
            </section>
          )}

          {toolList.length > 0 && (
          <section aria-labelledby="opens-h" className="fx-card order-5 medium:order-none flex flex-col gap-3">
            <h2 id="opens-h" className={`${mono} font-medium text-fx-subtle`}>OPENS AS YOU GO</h2>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
              {toolList.map((t) => {
                const left = t.s.need - t.s.have;
                return (
                  <li key={t.name} className="flex flex-col gap-1 rounded-lg border border-border p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      {t.s.open ? <Link href={t.href} className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold underline-offset-4 hover:underline">{t.name}</Link> : <span className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-text-secondary">{t.name}</span>}
                      <StateBadge state={t.s.open ? "open" : "locked"} label={t.s.open || t.s.need <= 1 ? undefined : `${left} more`} />
                    </div>
                    <span className="text-[0.8125rem] text-text-secondary">{t.s.open ? t.text : `${t.s.opensWhen}.`}</span>
                  </li>
                );
              })}
              <li className="flex flex-col gap-1 rounded-lg border border-border p-3.5">
                <div className="flex items-baseline justify-between gap-2"><span className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-text-secondary">Capstone and portfolio</span><span className={`${mono} text-fx-subtle`}>MODULE 06</span></div>
                <span className="text-[0.8125rem] text-text-secondary">The focus of module 06. Lessons before it link optional capstone milestones.</span>
              </li>
            </ul>
          </section>
          )}
        </>
      )}
    </main>
  );
}
