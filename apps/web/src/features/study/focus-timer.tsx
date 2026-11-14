"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/features/learn/shell/shell-context";
import { apiRead, apiSend, ensureSession } from "./study-api";
import type { Block } from "./types";
import { buttonClass } from "@/components/ui/button";

const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

/**
 * Always-visible focus timer (doc 11 feature 4). The SERVER owns the time: we only render
 * `plannedEndAt - (now + serverOffset)`. A background tab therefore cannot drift: on return we
 * recompute from timestamps (and refetch), never from a decremented counter.
 */
export function FocusTimer() {
  const { userId } = useShell();
  const [block, setBlock] = useState<Block | null>(null);
  const [offset, setOffset] = useState(0); // server clock - client clock
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const completing = useRef(false);

  const apply = useCallback((b: Block | null, serverNow?: string) => {
    setBlock(b && (b.state === "running" || b.state === "paused") ? b : null);
    if (serverNow) setOffset(new Date(serverNow).getTime() - Date.now());
  }, []);
  const refresh = useCallback(async () => {
    const r = await apiRead<{ block: Block | null; serverNow: string }>("/academy/me/blocks/current");
    if (r.ok) apply(r.data.block, r.data.serverNow);
  }, [apply]);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const tick = setInterval(() => setNow(Date.now()), 500);
    const onVisible = () => { if (document.visibilityState === "visible") { setNow(Date.now()); void refresh(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(first); clearInterval(tick); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  const remaining = block ? (block.state === "paused" ? block.remainingMs : new Date(block.plannedEndAt).getTime() - (now + offset)) : 0;

  useEffect(() => {
    if (!block || block.state !== "running" || remaining > 0 || completing.current) return;
    completing.current = true;
    void (async () => {
      const r = await apiSend("POST", `/academy/me/blocks/${block.id}/complete`);
      completing.current = false;
      if (r.ok) { setMsg(block.kind === "focus" ? "Focus block done. Stand up, stretch, then take a break." : "Break over. Ready for another focus block?"); setBlock(null); }
      else await refresh();
    })();
  }, [block, remaining, refresh]);

  async function start(kind: "focus" | "break") {
    setBusy(true); setMsg("");
    const sessionId = await ensureSession(userId);
    if (!sessionId) { setBusy(false); setMsg("Could not start. Check your connection."); return; }
    const r = await apiSend<Block>("POST", `/academy/me/sessions/${sessionId}/blocks`, { kind });
    setBusy(false);
    if (r.ok) apply(r.data, r.data.serverNow);
    else setMsg(r.status === 409 ? "A timer is already running (maybe on another device)." : (r.message ?? "Could not start."));
    if (!r.ok) await refresh();
  }
  async function act(verb: "pause" | "resume" | "cancel") {
    if (!block) return;
    setBusy(true);
    const r = await apiSend<Block>("POST", `/academy/me/blocks/${block.id}/${verb}`);
    setBusy(false);
    if (r.ok) { apply(r.data, r.data.serverNow); if (verb === "cancel") setMsg("Timer stopped. No penalty."); } else await refresh();
  }

  const btn = buttonClass({ shape: "md", variant: "outline", size: "sm", className: "px-3 text-xs font-semibold" });
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-border py-0.5 pl-2 pr-0.5 sm:gap-2 sm:pl-3" data-testid="focus-timer">
      <svg aria-hidden viewBox="0 0 24 24" className="hidden size-4 shrink-0 text-accent sm:block" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>
      <span role="timer" aria-live="off" aria-label={block ? `${block.kind === "focus" ? "Focus" : "Break"} time remaining` : "Focus timer"} className="font-mono text-sm tabular-nums">{block ? fmt(remaining) : "--:--"}</span>
      {block ? (
        <>
          <span className="hidden text-xs text-text-secondary sm:inline">{block.state === "paused" ? "paused" : block.kind === "focus" ? "focusing" : "break"}</span>
          {block.state === "paused" ? <button className={btn} disabled={busy} onClick={() => act("resume")}>Resume</button> : <button className={btn} disabled={busy} onClick={() => act("pause")}>Pause</button>}
          <button className={`${btn} hidden sm:inline-flex`} disabled={busy} onClick={() => act("cancel")}>Stop</button>
        </>
      ) : (
        <button className={`${btn} bg-accent text-canvas`} disabled={busy} onClick={() => start(msg.startsWith("Focus block done") ? "break" : "focus")}>{msg.startsWith("Focus block done") ? "Break" : "Start"}<span className="hidden sm:inline">{msg.startsWith("Focus block done") ? "" : " focus"}</span></button>
      )}
      <span role="status" className="sr-only">{msg}</span>
      {msg && <span aria-hidden className="absolute left-0 right-0 top-full hidden border-b border-border bg-black px-4 py-1 text-center text-xs text-text-secondary md:block">{msg}</span>}
    </div>
  );
}
