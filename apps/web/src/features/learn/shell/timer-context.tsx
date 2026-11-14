"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiRead } from "@/features/study/study-api";
import type { Block, FinishedBlock } from "@/features/study/types";
import { apiSend } from "@/lib/client-api";

export const fmtClock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

type Timer = {
  block: Block | null; remaining: number; busy: boolean;
  /** Text for the single assertive live region in the shell (block done, break over...). */
  announce: string; setAnnounce: (s: string) => void;
  offerBreak: boolean; setOfferBreak: (b: boolean) => void;
  start: (sessionId: string, kind: "focus" | "break", minutes: number) => Promise<{ ok: true } | { ok: false; status: number; message?: string }>;
  act: (verb: "pause" | "resume" | "cancel") => Promise<void>;
  /** Minutes the block has really counted so far (what "I'm done" would log). 0 when there is no block. */
  focusedMinutes: number;
  /** "I'm done": end now with the real minutes. `cancelled` means under a minute, which does not count. */
  finish: () => Promise<{ ok: true; outcome: "completed" | "cancelled" } | { ok: false }>;
  /** Forget the block locally (the session was completed, which ends it on the server). */
  clear: () => void;
};
const Ctx = createContext<Timer | null>(null);
export function useTimer(): Timer { const t = useContext(Ctx); if (!t) throw new Error("useTimer needs <TimerProvider>"); return t; }

/**
 * The ONE owner of the active focus/break block for the whole learner app. The SERVER owns the time: we render
 * `plannedEndAt - (now + serverOffset)`, so a background tab cannot drift. The chip in the app bar and the Session
 * tools panel both read this; there is a single interval and it only runs while a block exists.
 */
export function TimerProvider({ children }: { children: ReactNode }) {
  const [block, setBlock] = useState<Block | null>(null);
  const [offset, setOffset] = useState(0); // server clock - client clock
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState("");
  const [offerBreak, setOfferBreak] = useState(false);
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
    const first = setTimeout(() => void refresh(), 0); // restore a running block after reload or from another tab
    const onVisible = () => { if (document.visibilityState === "visible") { setNow(Date.now()); void refresh(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(first); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  const ticking = block?.state === "running";
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [ticking]);

  const remaining = block ? (block.state === "paused" ? block.remainingMs : new Date(block.plannedEndAt).getTime() - (now + offset)) : 0;

  useEffect(() => {
    if (!block || block.state !== "running" || remaining > 0 || completing.current) return;
    completing.current = true;
    void (async () => {
      const r = await apiSend("POST", `/academy/me/blocks/${block.id}/complete`);
      completing.current = false;
      if (r.ok) {
        setBlock(null);
        if (block.kind === "focus") { setOfferBreak(true); setAnnounce("Focus block done. Take a 5-minute break: stand up, look away from the screen."); }
        else setAnnounce("Break over. Ready for the next block when you are.");
      } else await refresh();
    })();
  }, [block, remaining, refresh]);

  const start = useCallback<Timer["start"]>(async (sessionId, kind, minutes) => {
    setBusy(true);
    const r = await apiSend<Block>("POST", `/academy/me/sessions/${sessionId}/blocks`, { kind, minutes });
    setBusy(false);
    if (!r.ok) return { ok: false, status: r.status, message: r.message };
    setNow(Date.now()); apply(r.data, r.data.serverNow); setOfferBreak(false); setAnnounce(kind === "break" ? "Break started." : "Focus block started.");
    return { ok: true };
  }, [apply]);

  const act = useCallback<Timer["act"]>(async (verb) => {
    if (!block) return;
    setBusy(true);
    const r = await apiSend<Block>("POST", `/academy/me/blocks/${block.id}/${verb}`);
    setBusy(false);
    if (r.ok) { setNow(Date.now()); apply(verb === "cancel" ? null : r.data, r.data.serverNow); if (verb === "cancel") setAnnounce("Timer reset. No penalty."); }
    else await refresh();
  }, [block, apply, refresh]);

  // What finishing now would count: running blocks up to now (never past the planned end), paused ones up to pausedAt.
  const focusedMinutes = block
    ? Math.max(0, Math.round(((block.pausedAt ? new Date(block.pausedAt).getTime() : Math.min(now + offset, new Date(block.plannedEndAt).getTime())) - new Date(block.startedAt).getTime() - block.pausedTotalMs) / 60_000))
    : 0;

  const finish = useCallback<Timer["finish"]>(async () => {
    if (!block) return { ok: false };
    setBusy(true);
    const r = await apiSend<FinishedBlock>("POST", `/academy/me/blocks/${block.id}/finish`);
    setBusy(false);
    if (!r.ok) { await refresh(); return { ok: false }; }
    setBlock(null);
    if (r.data.outcome === "cancelled") setAnnounce("Too short to count; block cancelled.");
    else if (block.kind === "focus") { setOfferBreak(true); setAnnounce("Focus block logged. Take a short break: stand up, look away from the screen."); }
    else setAnnounce("Break ended.");
    return { ok: true, outcome: r.data.outcome };
  }, [block, refresh]);

  const clear = useCallback(() => setBlock(null), []);
  const value = useMemo<Timer>(() => ({ block, remaining, busy, announce, setAnnounce, offerBreak, setOfferBreak, start, act, focusedMinutes, finish, clear }), [block, remaining, busy, announce, offerBreak, start, act, focusedMinutes, finish, clear]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {/* The only live region for timer events. It lives in the shell, so it keeps working while the tools panel is hidden. */}
      <div aria-live="assertive" role="status" className="sr-only" data-testid="timer-announce">{announce}</div>
    </Ctx.Provider>
  );
}
