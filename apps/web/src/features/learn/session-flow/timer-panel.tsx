"use client";
import { useState } from "react";
import { fmtClock as fmt, useTimer } from "@/features/learn/shell/timer-context";
import { BREAK } from "@/features/study/lengths";
import { DurationControl } from "@/features/study/duration-control";
import { DotIcon } from "@/components/ui/icons";

/**
 * The focus timer card of the Session tools (used by the side panel and the compact sheet). Start length comes from the
 * plan step (`minutes`); "I'm done" ends a running or paused focus block now with the real minutes, after a short inline
 * confirmation ("Log 18 min and finish?"), and a block under one minute is cancelled and says so.
 */
export function TimerPanel({ minutes, formBusy, step, msg, onStart, onStartBreak, breakMinutes, onBreakMinutes }: {
  minutes: number; formBusy: boolean; step: string; msg: string; onStart: () => void; onStartBreak: () => void; breakMinutes: number; onBreakMinutes: (n: number) => void;
}) {
  const { block, remaining, busy, announce, setAnnounce, offerBreak, setOfferBreak, act, finish, focusedMinutes } = useTimer();
  const [confirming, setConfirming] = useState(false);
  const isBreak = block?.kind === "break";
  const canFinish = !!block && block.kind === "focus";
  async function confirmDone() { setConfirming(false); await finish(); }
  return (
    <section aria-labelledby="timer-h" className={`flex flex-col gap-3.5 rounded-xl border bg-[#0A0A0A] p-5 medium:p-6 ${isBreak ? "border-accent" : "border-neutral-4"}`}>
      <div className="flex items-center justify-between font-mono text-[0.6875rem] tracking-[0.1em] text-fx-subtle">
        <h2 id="timer-h" className="m-0 text-[0.6875rem] font-medium">{isBreak ? "BREAK" : "FOCUS BLOCK"}</h2>
        <span className={block?.state === "running" ? "text-accent" : ""}>{block?.state === "running" ? <span className="inline-flex items-center gap-1"><DotIcon size={12} />RUNNING</span> : block?.state === "paused" ? "PAUSED" : offerBreak ? "DONE" : "READY"}</span>
      </div>
      <div role="timer" aria-label={block ? `${isBreak ? "Break" : "Focus block"}, ${Math.floor(remaining / 60000)} minutes ${Math.ceil((remaining % 60000) / 1000)} seconds left` : "Timer not running"} className="font-mono text-[3.5rem] leading-none tracking-tight">{block ? fmt(remaining) : fmt(minutes * 60_000)}</div>
      <div className="flex gap-2">
        {block ? <button type="button" disabled={busy || formBusy} onClick={() => act(block.state === "paused" ? "resume" : "pause")} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">{block.state === "paused" ? "Resume" : "Pause"}</button>
          : <button type="button" disabled={busy || formBusy} onClick={onStart} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">Start</button>}
        <button type="button" disabled={busy || !block} onClick={() => act("cancel")} className="min-h-11 rounded-md border border-neutral-4 px-4 py-3 disabled:opacity-50">Reset</button>
      </div>
      {canFinish && !confirming && <button type="button" disabled={busy} onClick={() => setConfirming(true)} className="min-h-11 rounded-md border border-accent px-3 font-semibold text-text-primary disabled:opacity-50">I&rsquo;m done</button>}
      {canFinish && confirming && (
        <div role="group" aria-label="Finish this focus block" className="flex flex-col gap-2 rounded-md border border-neutral-4 p-3">
          <p className="m-0 text-sm" aria-live="polite">{focusedMinutes < 1 ? "Less than a minute so far, so it won’t count. Stop anyway?" : `Log ${focusedMinutes} min and finish?`}</p>
          <div className="flex gap-2">
            <button type="button" autoFocus disabled={busy} onClick={confirmDone} className="min-h-11 flex-1 rounded-md bg-accent px-3 font-semibold text-canvas">{focusedMinutes < 1 ? "Stop" : "Log and finish"}</button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-md border border-neutral-4 px-3.5 text-fx-muted">Keep going</button>
          </div>
        </div>
      )}
      <div className="min-h-5 text-[0.8125rem] leading-normal text-[#E5E5E5]" data-testid="panel-announce">{announce}</div>
      {offerBreak && (
        <div className="flex flex-col gap-2">
          <DurationControl label="Break length" value={breakMinutes} onChange={onBreakMinutes} range={BREAK} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onStartBreak} className="min-h-11 flex-1 rounded-md border border-accent px-2.5 py-2.5 font-semibold">Start {breakMinutes}-min break</button>
            <button type="button" onClick={() => { setOfferBreak(false); setAnnounce("Break skipped."); }} className="min-h-11 rounded-md border border-neutral-4 px-3.5 text-fx-muted">Skip</button>
          </div>
        </div>
      )}
      {step !== "plan" && msg && <p role="alert" className="text-[0.8125rem] text-[#F2A07B]">{msg}</p>}
    </section>
  );
}
