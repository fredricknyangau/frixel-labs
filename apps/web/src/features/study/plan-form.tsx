"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Paper, Eyebrow, HandTitle, HandNote } from "./paper";
import { apiSend, rememberSession } from "./study-api";
import { useDraft } from "./use-draft";

type Next = { courseSlug: string; lessonSlug: string; title: string; lessonId: string; outcomes: string[] } | null;

/** Plan (#11): goal in Caveat on ruled paper, outcome chips, time chips. "Skip to the lesson" is always there. */
export function PlanForm({ next }: { next: Next }) {
  const router = useRouter();
  const [goal, setGoal, clearGoal] = useDraft("plan-goal");
  const [picked, setPicked] = useState<number[]>([]);
  const [minutes, setMinutes] = useState<25 | 50 | 75>(25);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const lessonHref = next ? `/learn/courses/${next.courseSlug}/${next.lessonSlug}` : "/learn";

  async function save(go: string) {
    setBusy(true); setError("");
    const r = await apiSend<{ id: string }>("POST", "/academy/me/sessions", { lessonId: next?.lessonId, goalText: goal.trim().slice(0, 500), outcomeKeys: picked, plannedMinutes: minutes });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Could not save your plan. Your words are kept here; try again."); return; }
    clearGoal(); rememberSession(r.data.id); router.push(go);
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Paper aria-labelledby="plan-h">
        <Eyebrow>02 · PLAN</Eyebrow>
        <HandTitle id="plan-h">What do you need to learn today?</HandTitle>
        {next && <p className="mb-3 text-sm" style={{ color: "var(--ink-soft)" }}>Next lesson: <strong>{next.title}</strong></p>}
        <label htmlFor="goal" className="mb-1 block text-sm font-semibold">In your own words</label>
        <textarea id="goal" rows={3} maxLength={500} value={goal} onChange={(e) => setGoal(e.target.value)} className="hand-input hand text-[1.7rem]" placeholder="I want to know when to use…" />
        {next && next.outcomes.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-sm font-semibold">Pick the outcomes you are aiming for</p>
            <div className="flex flex-wrap gap-2">{next.outcomes.map((o, i) => <button key={o} type="button" className="chip" aria-pressed={picked.includes(i)} onClick={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}>{picked.includes(i) ? "✓" : "+"} {o}</button>)}</div>
          </>
        )}
        <p className="mb-2 mt-5 text-sm font-semibold">How much time do you have?</p>
        <div className="flex flex-wrap gap-2">{([25, 50, 75] as const).map((m) => <button key={m} type="button" className="chip chip-lime" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}</div>
        <div role="alert">{error && <p className="mt-4 font-semibold note-red">{error}</p>}</div>
      </Paper>
      <aside className="flex flex-col gap-4">
        <HandNote>Writing your goal down first makes it easier to notice when you have actually got it.</HandNote>
        <p className="rounded-2xl border border-border p-4 text-sm leading-relaxed text-text-secondary">Your session: <strong className="text-text-primary">plan → method → focus → quiz → journal</strong>. Every step is optional. You can always just open the lesson.</p>
        <button type="button" className="btn-pill btn-lime" disabled={busy} onClick={() => save("/learn/method")}>Next: how will you study? →</button>
        <button type="button" className="btn-pill" disabled={busy} onClick={() => router.push(lessonHref)}>Skip to the lesson</button>
      </aside>
    </div>
  );
}
