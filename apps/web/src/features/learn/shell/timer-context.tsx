"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiRead } from "@/features/study/study-api";
import type { Block, FinishedBlock } from "@/features/study/types";
import { apiSend } from "@/lib/client-api";
import { autoRetryAllowed, endErrorMessage, isSettled, retryDelayMs, type EndedBlock } from "@/features/study/focus-gate";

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
  /** A block ended on the server (timer end or "I'm done"). The session screen refetches the session when this changes. */
  lastEnded: (EndedBlock & { blockId: string }) | null;
  /** Set while ending a block failed (offline, cold start). The block is NOT treated as ended; `retryEnd` tries again now. */
  endError: string;
  retryEnd: () => Promise<void>;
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
  const ending = useRef(false);
  const failures = useRef(0);
  const nextTry = useRef(0); // epoch ms: the tick will not retry a failed end before this
  const [lastEnded, setLastEnded] = useState<Timer["lastEnded"]>(null);
  const [endError, setEndError] = useState("");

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

  /**
   * The ONE way a block ends, for the timer reaching zero and for "I'm done". The server decides the outcome (`finish` caps the end
   * at the planned end and is idempotent, so a timer end plus a click, a double click or a retry all answer the same completed
   * block). Nothing is unlocked here on a guess: the screen unlocks from the session the server returns (see `lastEnded`).
   */
  const endBlock = useCallback(async (b: Block, by: "timer" | "user"): Promise<{ ok: true; outcome: "completed" | "cancelled" } | { ok: false }> => {
    if (ending.current) return { ok: false };
    ending.current = true; setBusy(true);
    const r = await apiSend<FinishedBlock>("POST", `/academy/me/blocks/${b.id}/finish`);
    ending.current = false; setBusy(false);
    if (!r.ok) {
      if (isSettled(r.status)) {
        // Already ended elsewhere (another tab or device) or gone: nothing to retry. Resync the block and tell the screen to re-read its session.
        failures.current = 0; setEndError(""); await refresh();
        setLastEnded({ blockId: b.id, sessionId: b.sessionId, kind: b.kind, outcome: "unknown" });
        return { ok: false };
      }
      failures.current += 1; nextTry.current = Date.now() + retryDelayMs(failures.current);
      setEndError(endErrorMessage(r.message, failures.current));
      return { ok: false };
    }
    failures.current = 0; nextTry.current = 0; setEndError("");
    setBlock(null);
    if (r.data.outcome === "cancelled") setAnnounce("Too short to count; block cancelled.");
    else if (b.kind === "focus") { setOfferBreak(true); setAnnounce(by === "timer" ? "Focus block done. Take a 5-minute break: stand up, look away from the screen." : "Focus block logged. Take a short break: stand up, look away from the screen."); }
    else setAnnounce(by === "timer" ? "Break over. Ready for the next block when you are." : "Break ended.");
    setLastEnded({ blockId: b.id, sessionId: b.sessionId, kind: b.kind, outcome: r.data.outcome });
    return { ok: true, outcome: r.data.outcome };
  }, [refresh]);

  // Time is up by the server-anchored end, so a throttled background tab catches up on its next tick. A failed attempt waits out its backoff.
  useEffect(() => {
    if (!block || block.state !== "running" || remaining > 0 || ending.current || !autoRetryAllowed(failures.current) || Date.now() < nextTry.current) return;
    void endBlock(block, "timer");
  }, [block, remaining, endBlock]);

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

  const finish = useCallback<Timer["finish"]>(async () => (block ? endBlock(block, "user") : { ok: false }), [block, endBlock]);
  const retryEnd = useCallback(async () => { nextTry.current = 0; failures.current = 0; if (block) await endBlock(block, block.state === "running" && remaining <= 0 ? "timer" : "user"); }, [block, remaining, endBlock]);

  const clear = useCallback(() => setBlock(null), []);
  const value = useMemo<Timer>(() => ({ block, remaining, busy, announce, setAnnounce, offerBreak, setOfferBreak, start, act, focusedMinutes, finish, lastEnded, endError, retryEnd, clear }), [block, remaining, busy, announce, offerBreak, start, act, focusedMinutes, finish, lastEnded, endError, retryEnd, clear]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {/* The only live region for timer events. It lives in the shell, so it keeps working while the tools panel is hidden. */}
      <div aria-live="assertive" role="status" className="sr-only" data-testid="timer-announce">{announce}</div>
    </Ctx.Provider>
  );
}
