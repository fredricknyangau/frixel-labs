"use client";
import { useState } from "react";
import { apiSend } from "@/lib/client-api";

const STEPS = [
  { id: "play", title: "Open an API playground", desc: "A browser-based place to try prompts. 5 minutes." },
  { id: "key", title: "Keep your API key out of your code", desc: "Store it in an environment variable." },
  { id: "notes", title: "Start a prompt notebook", desc: "One file where every prompt you try gets saved with its result." },
] as const;

/** Day-one checklist (Dashboard board, "new" state). Ticks are saved per account through setup-progress. */
export function SetupChecklist({ done: initial, firstSessionDone }: { done: string[]; firstSessionDone: boolean }) {
  const [done, setDone] = useState(new Set(initial));
  const [msg, setMsg] = useState("");
  async function toggle(id: string) {
    const on = !done.has(id);
    const flip = (v: boolean) => setDone((d) => { const n = new Set(d); if (v) n.add(id); else n.delete(id); return n; });
    flip(on);
    const r = await apiSend("PUT", "/academy/me/setup-progress", { stepKey: id, done: on });
    if (!r.ok) { flip(!on); setMsg("Could not save that tick. Try again."); } else setMsg("");
  }
  const count = STEPS.filter((s) => done.has(s.id)).length + (firstSessionDone ? 1 : 0);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="setup-h" className="text-xl font-semibold">Module 00 · Setup checklist</h2>
        <span role="status" className="font-mono text-xs text-accent">{count} of {STEPS.length + 1} done</span>
      </div>
      <p className="max-w-[620px] text-sm leading-relaxed text-[#B5B5B5]">Never used an API playground or a terminal? Start here. Tick each step off when it&rsquo;s done.</p>
      <ol className="flex flex-col gap-2">
        {STEPS.map((s) => {
          const on = done.has(s.id);
          return (
            <li key={s.id}>
              <button type="button" aria-pressed={on} onClick={() => toggle(s.id)} className={`flex min-h-11 w-full items-start gap-3.5 rounded-lg border bg-black p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${on ? "border-[#6F8A1A]" : "border-neutral-4"}`}>
                <span aria-hidden="true" className={`inline-flex size-[22px] flex-none items-center justify-center rounded border-[1.5px] text-sm font-bold text-canvas ${on ? "border-accent bg-accent" : "border-[#8A8A8A]"}`}>{on ? "✓" : ""}</span>
                <span className="flex flex-col gap-0.5"><span className="text-[0.9375rem] font-semibold">{s.title}</span><span className="text-[0.8125rem] text-[#B5B5B5]">{s.desc}</span></span>
              </button>
            </li>
          );
        })}
        <li className="flex items-start gap-3.5 rounded-lg border border-border p-3.5">
          <span aria-hidden="true" className={`inline-flex size-[22px] flex-none items-center justify-center rounded border-[1.5px] text-sm font-bold text-canvas ${firstSessionDone ? "border-accent bg-accent" : "border-[#8A8A8A]"}`}>{firstSessionDone ? "✓" : ""}</span>
          <span className="flex flex-col gap-0.5"><span className="text-[0.9375rem] font-semibold">Do your first session</span><span className="text-[0.8125rem] text-[#B5B5B5]">Ticks itself when you log it. 25 minutes.</span></span>
        </li>
      </ol>
      <p role="alert" className="text-sm text-[#F2A07B]">{msg}</p>
    </>
  );
}

const GOALS = [3, 5, 7] as const;
/** Weekly goal picker: saves weeklySessionTarget. */
export function GoalPicker({ initial }: { initial: number }) {
  const [goal, setGoal] = useState(initial);
  const [msg, setMsg] = useState("");
  async function pick(n: number) {
    const prev = goal; setGoal(n);
    const r = await apiSend("PUT", "/academy/me/preferences", { weeklySessionTarget: n });
    if (!r.ok) { setGoal(prev); setMsg("Could not save your goal. Try again."); } else setMsg("");
  }
  return (
    <div className="flex flex-col gap-2.5">
      <div id="goal-label" className="text-sm font-semibold">Weekly goal</div>
      <div role="group" aria-labelledby="goal-label" className="flex flex-wrap gap-2">
        {GOALS.map((n) => (
          <button key={n} type="button" aria-pressed={goal === n} onClick={() => pick(n)} className={`min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${goal === n ? "border-accent bg-accent text-canvas" : "border-neutral-4"}`}>{n} sessions / week</button>
        ))}
      </div>
      <p role="alert" className="text-sm text-[#F2A07B]">{msg}</p>
    </div>
  );
}
