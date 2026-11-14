import type { Profile } from "@/features/study/types";

/** Compact learning summary at the top of the profile: courses, lessons done, this week against the target. */
export function SummaryCard({ s }: { s: Profile["summary"] }) {
  const week = s.weeklyTarget === null ? `${s.sessionsThisWeek} ${s.sessionsThisWeek === 1 ? "session" : "sessions"} this week` : `${s.sessionsThisWeek} of ${s.weeklyTarget} sessions this week`;
  const cell = "flex min-w-0 flex-col gap-0.5";
  return (
    <section aria-label="Your learning summary" className="rounded-xl border border-[#2F3B10] bg-[#0B0E05] p-5 medium:p-6">
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-4 medium:grid-cols-4">
        <div className={cell}><dt className="font-mono text-[0.6875rem] tracking-[0.08em] text-fx-subtle">COURSES</dt><dd className="m-0 font-mono text-2xl">{s.courses}</dd></div>
        <div className={cell}><dt className="font-mono text-[0.6875rem] tracking-[0.08em] text-fx-subtle">LESSONS DONE</dt><dd className="m-0 font-mono text-2xl">{s.lessonsCompleted}</dd></div>
        <div className={cell}><dt className="font-mono text-[0.6875rem] tracking-[0.08em] text-fx-subtle">FOCUS THIS WEEK</dt><dd className="m-0 font-mono text-2xl">{s.focusMinutesThisWeek}<span className="text-sm text-text-secondary"> min</span></dd></div>
        <div className={cell}><dt className="font-mono text-[0.6875rem] tracking-[0.08em] text-fx-subtle">SESSIONS</dt><dd className="m-0 text-sm text-[#E5E5E5]">{week}</dd></div>
      </dl>
    </section>
  );
}
