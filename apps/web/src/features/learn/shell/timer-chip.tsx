"use client";
import Link from "next/link";
import { focusRing, Icon } from "./nav-items";
import { useShell } from "./shell-context";
import { fmtClock, useTimer } from "./timer-context";
import { useToolsBeside } from "./use-media";
import { routes } from "@/lib/routes";

/**
 * App-bar timer chip. Reads the same provider as the Session tools panel (one source of truth, no second interval).
 * It is not a live region: announcements come from the shell's single live region, never per second.
 */
export function TimerChip() {
  const { block, remaining, act, busy } = useTimer();
  const { session, toolsVisible, setToolsVisible, setSheetOpen } = useShell();
  const medium = useToolsBeside(); // tools beside the paper (focus the panel), else the sheet
  if (!block) return null;
  const isBreak = block.kind === "break", paused = block.state === "paused";
  const state = paused ? "paused" : isBreak ? "break" : "running";
  const name = `${isBreak ? "Break" : "Focus"} timer ${fmtClock(remaining)}, ${paused ? "paused" : "running"}`;
  const dot = paused ? "bg-fx-subtle" : isBreak ? "bg-info" : "bg-accent";
  const body = "inline-flex h-11 min-w-11 items-center gap-2 rounded-l-full pl-3 pr-2 font-mono text-sm tabular-nums text-text-primary no-underline";

  function openPanel() {
    if (!medium) { setSheetOpen(true); return; }
    setToolsVisible(true);
    setTimeout(() => document.getElementById("session-tools")?.focus(), 0);
  }
  const content = (<><span aria-hidden="true" data-state={state} className={`size-2 rounded-full ${dot}`} /><span data-testid="chip-time">{fmtClock(remaining)}</span></>);

  return (
    <div className="flex items-center rounded-full border border-neutral-4 bg-surface-1" data-testid="timer-chip">
      {session ? (
        <button type="button" onClick={openPanel} aria-label={`${name}. Open session tools`} aria-controls={medium ? "session-tools" : undefined} aria-expanded={medium ? toolsVisible : undefined} className={`${body} ${focusRing}`}>{content}</button>
      ) : (
        <Link href={routes.studyHref()} aria-label={`${name}. Go to today’s session`} className={`${body} ${focusRing}`}>{content}</Link>
      )}
      <button type="button" disabled={busy} onClick={() => void act(paused ? "resume" : "pause")} aria-label={paused ? "Resume timer" : "Pause timer"}
        className={`inline-flex size-11 items-center justify-center rounded-r-full text-text-primary hover:bg-surface-2 disabled:opacity-50 ${focusRing}`}>
        <Icon d={paused ? "M8 5v14l11-7z" : "M8 5v14M16 5v14"} />
      </button>
    </div>
  );
}
