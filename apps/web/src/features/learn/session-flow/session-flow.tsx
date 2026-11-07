"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useReadAloud } from "@/features/learn/reader/read-aloud";
import { Modal } from "@/features/learn/shell/modal";
import { useShell } from "@/features/learn/shell/shell-context";
import { fmtClock as fmt, useTimer } from "@/features/learn/shell/timer-context";
import { useMedium } from "@/features/learn/shell/use-media";
import type { Method, Session } from "@/features/study/types";
import { apiSend } from "@/lib/client-api";

type Step = "plan" | "focus" | "check" | "reflect" | "done";
const ORDER: Exclude<Step, "done">[] = ["plan", "focus", "check", "reflect"];
const LABEL: Record<Step, string> = { plan: "Plan", focus: "Focus", check: "Check", reflect: "Reflect", done: "Done" };
const LONG: Record<Exclude<Step, "done">, string> = { plan: "Plan the goal and method", focus: "Focus block on the lesson", check: "End-of-lesson questions", reflect: "Journal line for next time" };
const RATING_WORDS = ["Confusing", "Unclear in places", "OK", "Clear", "Very clear"];
const ink = "text-[#1C1B19]";
const darkBtn = "min-h-12 rounded-md bg-[#1C1B19] px-[22px] py-3.5 text-[0.9375rem] font-semibold text-[#F3EFE4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19]";
const pill = "min-h-11 rounded-full border-[1.5px] border-[#1C1B19] bg-transparent px-3.5 py-2 text-[0.8125rem] font-medium text-[#1C1B19] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19]";

export type FlowProps = {
  initialStep: Step; lesson: { id: string; courseSlug: string; slug: string; title: string; code: string | null; bodyHtml: string; summaryHtml: string; hasQuiz: boolean };
  methods: Method[]; defaultMinutes: 25 | 50; lastFuzzyLine: string | null; initialNotes: { id: string; text: string }[];
  quizSlot: ReactNode; // the server-scored quiz (Assessment), rendered by the page
};

/** The study session (Session board): plan -> focus -> check -> reflect -> done. All timing, scoring and saving is on the server. */
export function SessionFlow({ initialStep, lesson, methods, defaultMinutes, lastFuzzyLine, initialNotes, quizSlot }: FlowProps) {
  const [step, setStep] = useState<Step>(initialStep);
  const [goal, setGoal] = useState("");
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [minutes, setMinutes] = useState<25 | 50>(defaultMinutes);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [notes, setNotes] = useState(initialNotes);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteErr, setNoteErr] = useState("");
  const [journal, setJournal] = useState({ learned: "", hard: "", next: "" });
  const [recap, setRecap] = useState<Session["recap"] | null>(null);
  const [rating, setRating] = useState(0);
  const { block, remaining, busy, announce, setAnnounce, offerBreak, setOfferBreak, start, act, clear } = useTimer();
  const { toolsVisible, setToolsVisible, sheetOpen, setSheetOpen, setSession } = useShell();
  const medium = useMedium();
  const ra = useReadAloud("session-lesson");
  const method = methods.find((m) => m.id === methodId);

  // A block already running (reload, another tab) puts the learner back on the focus step with its session.
  const [restoredFor, setRestoredFor] = useState<string | null>(null);
  if (block && block.id !== restoredFor) {
    setRestoredFor(block.id); setSessionId(block.sessionId);
    if (block.kind === "focus" && step === "plan") setStep("focus");
  }

  const stepLabel = LABEL[step];
  useEffect(() => { setSession({ code: lesson.code, step: stepLabel }); }, [setSession, lesson.code, stepLabel]);
  useEffect(() => () => setSession(null), [setSession]);

  async function ensureSession(): Promise<string | null> {
    if (sessionId) return sessionId;
    const r = await apiSend<{ id: string }>("POST", "/academy/me/sessions", { lessonId: lesson.id, goalText: goal.trim().slice(0, 500), plannedMinutes: 25, methodId: methodId || undefined });
    if (!r.ok) { setMsg(r.message ?? "Could not start the session. Check your connection."); return null; }
    setSessionId(r.data.id); return r.data.id;
  }
  async function startBlock(kind: "focus" | "break", mins: number) {
    setFormBusy(true); setMsg("");
    const id = await ensureSession();
    if (!id) { setFormBusy(false); return false; }
    const r = await start(id, kind, mins);
    setFormBusy(false);
    if (!r.ok) { setMsg(r.status === 409 ? "A timer is already running (maybe on another device)." : (r.message ?? "Could not start the timer.")); return false; }
    return true;
  }
  async function goFocus() { stopSpeech(); setStep("focus"); if (!block && !(await startBlock("focus", minutes))) return; }
  function stopSpeech() { if (ra.state !== "idle") ra.stop(); }
  async function addNote() {
    const text = noteDraft.trim(); if (!text) { setNoteErr("Write a note first."); return; }
    const r = await apiSend<{ id: string; text: string }>("POST", `/academy/me/lessons/${lesson.id}/notes`, { text });
    if (r.ok) { setNotes((n) => [...n, r.data]); setNoteDraft(""); setNoteErr(""); } else setNoteErr(r.message ?? "Could not save the note.");
  }
  async function logSession() {
    setFormBusy(true); setMsg("");
    const id = await ensureSession();
    if (!id) { setFormBusy(false); return; }
    if (journal.learned.trim() || journal.hard.trim() || journal.next.trim()) {
      const j = await apiSend("POST", "/academy/me/journal", { sessionId: id, ...journal });
      if (!j.ok) { setFormBusy(false); setMsg(j.message ?? "Could not save your journal line. Your words are still here; try again."); return; }
    }
    const c = await apiSend<Session>("POST", `/academy/me/sessions/${id}/complete`);
    setFormBusy(false);
    if (!c.ok) { setMsg(c.message ?? "Could not log the session."); return; }
    setRecap(c.data.recap); clear(); setStep("done");
  }
  async function rate(n: number) {
    if (!sessionId) return;
    const r = await apiSend("POST", `/academy/me/sessions/${sessionId}/clarity`, { rating: n });
    if (r.ok) setRating(n); else if (r.status === 409) setMsg("You already rated this session.");
  }

  const cur = step === "done" ? 4 : ORDER.indexOf(step);
  const isBreak = block?.kind === "break";
  const eyebrow = { plan: "STEP 1 OF 4 · PLAN", focus: `STEP 2 OF 4 · FOCUS${method ? ` · ${method.name.toUpperCase()}` : ""}`, check: "STEP 3 OF 4 · CHECK", reflect: "STEP 4 OF 4 · REFLECT", done: "SESSION COMPLETE" }[step];
  const h1 = "hand m-0 text-[2.5rem] font-bold leading-[72px]";

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-start gap-6 px-4 pb-16 pt-5 medium:px-5 medium:pt-7">
      <header className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <Link href="/learn/map" className="inline-flex min-h-11 items-center text-[#B5B5B5] no-underline">Roadmap</Link><span aria-hidden="true" className="text-neutral-4">/</span>
          <span>{lesson.code ? `${lesson.code} ` : ""}{lesson.title}</span>
        </div>
        <div className="flex w-full flex-col gap-2 medium:w-auto medium:flex-row medium:items-center medium:gap-3">
          <nav aria-label="Session steps" className="w-full medium:w-auto">
            <p aria-hidden="true" className="mb-1.5 font-mono text-[0.6875rem] tracking-[0.1em] text-[#8A8A8A] medium:hidden">STEP {Math.min(cur + 1, 4)} OF 4</p>
            <ol className="grid grid-cols-4 gap-1.5 medium:flex medium:flex-wrap">
              {ORDER.map((id, i) => {
                const active = i === cur, done = i < cur;
                return (
                  <li key={id} className="contents"><button type="button" aria-current={active ? "step" : undefined} disabled={step === "done"} onClick={() => { stopSpeech(); setStep(id); }}
                    className={`min-h-11 rounded-full border px-1 text-[0.8125rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:px-4 ${active ? "border-accent bg-accent font-semibold text-canvas" : `border-neutral-4 ${done ? "text-text-primary" : "text-[#B5B5B5]"}`}`}>
                    {done ? "✓ " : ""}{LABEL[id]}<span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span></button></li>
                );
              })}
            </ol>
          </nav>
          <button type="button" aria-expanded={toolsVisible} aria-controls="session-tools" onClick={() => setToolsVisible(!toolsVisible)}
            className="hidden min-h-11 items-center rounded-full border border-neutral-4 px-4 text-[0.8125rem] font-medium text-[#B5B5B5] hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:inline-flex">
            {toolsVisible ? "Hide tools" : "Show tools"}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="min-w-0 flex-[999_1_600px] focus:outline-none">
        <div className="paper paper-ruled paper-margin min-h-[760px] py-8 pr-7">
          <p className="font-mono text-[0.6875rem] tracking-[0.1em]" style={{ color: "var(--ink-soft)" }}>{eyebrow}</p>

          {step === "plan" && (
            <div className="flex flex-col">
              <h1 className={h1}>Today&rsquo;s plan</h1>
              <label className="flex flex-col text-[0.9375rem]">Goal for this session
                <input type="text" value={goal} maxLength={500} onChange={(e) => setGoal(e.target.value)} placeholder="Turn a vague instruction into one I can check." className={`hand border-0 border-b-[1.5px] border-dashed border-[#8C8676] bg-transparent p-0 text-[1.625rem] leading-9 ${ink}`} />
              </label>
              <div id="method-label" className="mt-7 text-[0.9375rem]">How do you want to study it today?</div>
              <div role="group" aria-labelledby="method-label" className="my-2 mb-6 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3 leading-snug">
                {methods.map((m) => (
                  <button key={m.id} type="button" aria-pressed={methodId === m.id} onClick={() => setMethodId(m.id)} className={`min-h-[72px] rounded-lg border-[1.5px] px-4 py-3.5 text-left ${ink} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19] ${methodId === m.id ? "border-[#1C1B19] bg-accent" : "border-[#8C8676] bg-[#FBF9F2]"}`}>
                    <span className="block text-[0.9375rem] font-semibold">{m.name}</span><span className="mt-1 block text-[0.8125rem] text-[#4A463E]">{m.howTo}</span>
                  </button>
                ))}
              </div>
              <div id="block-label" className="text-[0.9375rem]">Focus block length</div>
              <div role="group" aria-labelledby="block-label" className="mb-7 mt-2 flex gap-2.5 leading-snug">
                {([25, 50] as const).map((n) => <button key={n} type="button" aria-pressed={minutes === n} onClick={() => setMinutes(n)} className={`min-h-11 rounded-full border-[1.5px] border-[#1C1B19] px-[18px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19] ${minutes === n ? "bg-[#1C1B19] text-[#F3EFE4]" : "bg-transparent text-[#1C1B19]"}`}>{n} min</button>)}
              </div>
              {lastFuzzyLine && <p className="hand text-[1.375rem]" style={{ color: "var(--ink-soft)" }}>From your last journal: “{lastFuzzyLine}”</p>}
              <div className="mt-6 leading-snug"><button type="button" disabled={busy || formBusy} onClick={goFocus} className={darkBtn}>Start focus block</button></div>
              <p role="alert" className="mt-3 text-sm font-semibold note-red">{msg}</p>
            </div>
          )}

          {step === "focus" && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className={h1}>{lesson.title}</h1>
                <div className="flex flex-wrap gap-2 leading-snug">
                  {ra.supported && <button type="button" aria-pressed={ra.state !== "idle"} onClick={() => (ra.state === "idle" ? ra.play("all") : ra.stop())} className={pill}>{ra.state === "idle" ? "▶ Read aloud" : "■ Stop reading"}</button>}
                  <button type="button" aria-expanded={showSummary} aria-controls="lesson-summary" onClick={() => setShowSummary((s) => !s)} className={pill}>{showSummary ? "Hide summary" : "Show summary"}</button>
                </div>
              </div>
              {ra.supported === false && <p className="text-[0.8125rem]" style={{ color: "var(--ink-soft)" }}>Read aloud isn&rsquo;t available in this browser. Chrome, Edge and Safari support it.</p>}
              <p role="status" className="sr-only">{ra.status}</p>
              {method?.slug === "practice-first" && (
                <div className="my-3 rounded-lg border-[1.5px] border-dashed border-[#1C1B19] bg-[#FBF9F2] px-4 py-3 leading-normal">
                  <p className="hand text-2xl font-bold">Try it first</p>
                  <label className="flex flex-col gap-1.5 text-sm">Before you read: how would you do what this lesson teaches? Write your attempt. (It stays on this page; nothing is scored.)
                    <textarea rows={2} className="resize-y rounded-md border border-[#8C8676] bg-white p-2.5 text-[#1C1B19]" />
                  </label>
                </div>
              )}
              {showSummary && <div id="lesson-summary" className="hand my-2.5 rounded bg-accent px-4 py-1.5 text-[1.4375rem] leading-[34px] text-[#1C1B19] [&_li]:list-none [&_ul]:m-0 [&_ul]:p-0" dangerouslySetInnerHTML={{ __html: lesson.summaryHtml }} />}
              <article id="session-lesson" className="lesson-prose ink-body" dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }} />

              <section aria-labelledby="notes-h" className="mt-7 flex flex-col">
                <h2 id="notes-h" className="hand m-0 text-[1.75rem] font-bold">Your margin notes</h2>
                {notes.length === 0 && <p className="text-sm" style={{ color: "var(--ink-soft)" }}>Nothing yet. Write what you&rsquo;d tell a friend about this lesson.</p>}
                <ul>{notes.map((n) => <li key={n.id} className="hand text-2xl">✎ {n.text}</li>)}</ul>
                <div className="mt-1.5 flex flex-wrap items-end gap-2 leading-snug">
                  <label className="flex flex-[1_1_260px] flex-col gap-1 text-[0.8125rem] text-[#4A463E]">Add a note
                    <input type="text" maxLength={280} value={noteDraft} onChange={(e) => { setNoteDraft(e.target.value); setNoteErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addNote(); } }} className="hand min-h-11 rounded-md border border-[#8C8676] bg-[#FBF9F2] p-2.5 text-[1.375rem] text-[#1C1B19]" />
                  </label>
                  <button type="button" onClick={addNote} className="min-h-12 rounded-md border-[1.5px] border-[#1C1B19] px-4 font-semibold text-[#1C1B19] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19]">Save note</button>
                </div>
                <p role="alert" className="text-sm font-semibold note-red">{noteErr}</p>
              </section>
              <div className="mt-7 leading-snug"><button type="button" onClick={() => { stopSpeech(); setStep("check"); }} className={darkBtn}>I&rsquo;ve read it, check me</button></div>
            </div>
          )}

          {step === "check" && (
            <div className="flex flex-col">
              <h1 className={h1}>Check yourself</h1>
              {lesson.hasQuiz ? <div className="study-quiz leading-normal">{quizSlot}</div> : <p className="text-[0.9375rem]">This lesson has no questions yet. Write your journal line instead.</p>}
              <div className="mt-6 leading-snug"><button type="button" onClick={() => setStep("reflect")} className={darkBtn}>Write my journal line</button></div>
            </div>
          )}

          {step === "reflect" && (
            <div className="flex flex-col">
              <h1 className={h1}>Journal</h1>
              {([["learned", "What clicked today?", 2], ["hard", "What’s still fuzzy?", 2], ["next", "Next session I’ll start with…", 1]] as const).map(([k, label, rows], i) => (
                <label key={k} className={`flex flex-col text-[0.9375rem] ${i ? "mt-[18px]" : ""}`}>{label}
                  <textarea rows={rows} maxLength={2000} value={journal[k]} onChange={(e) => setJournal((j) => ({ ...j, [k]: e.target.value }))} className={`hand resize-none border-0 border-b-[1.5px] border-dashed border-[#8C8676] bg-transparent p-0 text-2xl leading-9 ${ink}`} />
                </label>
              ))}
              <p className="mt-3 text-[0.8125rem] leading-normal" style={{ color: "var(--ink-soft)" }}>Your last line opens the plan step of your next session. Only you can read your journal.</p>
              <div className="mt-6 leading-snug"><button type="button" disabled={busy || formBusy} onClick={logSession} className={darkBtn}>Log this session</button></div>
              <p role="alert" className="mt-3 text-sm font-semibold note-red">{msg}</p>
            </div>
          )}

          {step === "done" && (
            <div className="flex flex-col">
              <h1 className="hand m-0 text-[2.75rem] font-bold leading-[72px]">Session logged ✓</h1>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 text-base">
                <dt className="text-[#4A463E]">Method</dt><dd className="m-0 font-semibold">{method?.name ?? "Not chosen"}</dd>
                <dt className="text-[#4A463E]">Focus</dt><dd className="m-0 font-semibold">{recap?.focusMinutes ?? 0} {recap?.focusMinutes === 1 ? "minute" : "minutes"}</dd>
                <dt className="text-[#4A463E]">Quiz</dt><dd className="m-0 font-semibold">{recap?.quiz ? `best ${recap.quiz.bestPercent}% in ${recap.quiz.attempts} ${recap.quiz.attempts === 1 ? "attempt" : "attempts"}` : "none taken"}</dd>
                <dt className="text-[#4A463E]">Margin notes</dt><dd className="m-0 font-semibold">{notes.length}</dd>
              </dl>
              <p className="hand mt-3 text-2xl" style={{ color: "var(--ink-soft)" }}>Questions you missed will come back in your review queue.</p>
              <fieldset className="mt-6 border-0 p-0 leading-snug">
                <legend className="mb-2.5 p-0 text-[0.9375rem] font-semibold">How clear was this lesson?</legend>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={rating === n} aria-label={`${n} of 5, ${RATING_WORDS[n - 1]}`} disabled={rating !== 0} onClick={() => rate(n)} className={`h-12 w-[52px] rounded-md border-[1.5px] border-[#1C1B19] text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19] ${rating === n ? "bg-[#1C1B19] text-[#F3EFE4]" : "bg-transparent text-[#1C1B19]"}`}>{n}</button>)}
                </div>
                <div className="mt-1.5 flex max-w-[296px] justify-between text-xs text-[#4A463E]"><span>Confusing</span><span>Very clear</span></div>
                <p role="status" className="mt-2 min-h-5 text-sm">{rating ? "Thanks. This goes to the Academy team." : msg}</p>
              </fieldset>
              <div className="mt-5 flex flex-wrap gap-3 leading-snug">
                <a href="/learn/plan" className={`${darkBtn} no-underline`}>Plan the next session</a>
                <Link href="/learn" className="inline-flex min-h-12 items-center rounded-md border-[1.5px] border-[#1C1B19] px-[22px] text-[0.9375rem] font-semibold text-[#1C1B19] no-underline">Back to dashboard</Link>
              </div>
            </div>
          )}
        </div>
      </main>

      {medium ? (
        <aside id="session-tools" tabIndex={-1} aria-label="Session tools" hidden={!toolsVisible} className="hidden min-w-0 flex-[1_1_280px] flex-col gap-4 focus:outline-none medium:flex medium:[&[hidden]]:hidden">

        <section aria-labelledby="timer-h" className={`flex flex-col gap-3.5 rounded-xl border bg-[#0A0A0A] p-[22px] ${isBreak ? "border-accent" : "border-neutral-4"}`}>
          <div className="flex items-center justify-between font-mono text-[0.6875rem] tracking-[0.1em] text-[#8A8A8A]"><h2 id="timer-h" className="m-0 text-[0.6875rem] font-medium">{isBreak ? "BREAK" : "FOCUS BLOCK"}</h2><span className={block?.state === "running" ? "text-accent" : ""}>{block?.state === "running" ? "● RUNNING" : block?.state === "paused" ? "PAUSED" : offerBreak ? "DONE" : "READY"}</span></div>
          <div role="timer" aria-label={block ? `${isBreak ? "Break" : "Focus block"}, ${Math.floor(remaining / 60000)} minutes ${Math.ceil((remaining % 60000) / 1000)} seconds left` : "Timer not running"} className="font-mono text-[3.5rem] leading-none tracking-tight">{block ? fmt(remaining) : fmt(minutes * 60_000)}</div>
          <div className="flex gap-2">
            {block ? <button type="button" disabled={busy || formBusy} onClick={() => act(block.state === "paused" ? "resume" : "pause")} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">{block.state === "paused" ? "Resume" : "Pause"}</button>
              : <button type="button" disabled={busy || formBusy} onClick={() => startBlock("focus", minutes)} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">Start</button>}
            <button type="button" disabled={busy || !block} onClick={() => act("cancel")} className="min-h-11 rounded-md border border-neutral-4 px-4 py-3 disabled:opacity-50">Reset</button>
          </div>
          <div className="min-h-5 text-[0.8125rem] leading-normal text-[#E5E5E5]" data-testid="panel-announce">{announce}</div>
          {offerBreak && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => startBlock("break", 5)} className="min-h-11 flex-1 rounded-md border border-accent px-2.5 py-2.5 font-semibold">Start 5-min break</button>
              <button type="button" onClick={() => { setOfferBreak(false); setAnnounce("Break skipped."); }} className="min-h-11 rounded-md border border-neutral-4 px-3.5 text-[#B5B5B5]">Skip</button>
            </div>
          )}
          {step !== "plan" && msg && <p role="alert" className="text-[0.8125rem] text-[#F2A07B]">{msg}</p>}
        </section>

        <section aria-labelledby="checklist-h" className="flex flex-col gap-3 rounded-xl border border-neutral-4 p-[22px]">
          <h2 id="checklist-h" className="m-0 font-mono text-[0.6875rem] font-medium tracking-[0.1em] text-[#8A8A8A]">THIS SESSION</h2>
          <ol className="flex flex-col gap-3">
            {ORDER.map((id, i) => {
              const active = i === cur, done = i < cur;
              return <li key={id} className="flex items-center gap-2.5 text-sm"><span aria-hidden="true" className={`size-2.5 flex-none rounded-full border-[1.5px] ${done ? "border-accent bg-accent" : active ? "border-accent" : "border-[#8A8A8A]"}`} /><span className={done ? "text-[#B5B5B5] line-through" : active ? "" : "text-[#8A8A8A]"}>{LONG[id]}<span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span></span></li>;
            })}
          </ol>
        </section>

        <section aria-labelledby="partner-h" className="flex flex-col gap-2 rounded-xl border border-dashed border-neutral-4 p-[22px]">
          <div className="flex items-center justify-between"><h2 id="partner-h" className="m-0 text-sm font-semibold">Ask about this lesson</h2><span className="font-mono text-[0.6875rem] text-[#B5B5B5]">PLANNED</span></div>
          <p className="m-0 text-[0.8125rem] leading-normal text-[#B5B5B5]">An AI study partner limited to this lesson. Not in the pilot until we can test its answers.</p>
        </section>
        </aside>
      ) : (
        <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} label="Session tools" variant="sheet">
          <aside id="session-tools" aria-label="Session tools" className="flex flex-col gap-4 p-4">
            <div className="flex items-center justify-between"><span aria-hidden="true" className="h-1 w-10 rounded-full bg-neutral-4" /><button type="button" autoFocus onClick={() => setSheetOpen(false)} className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-4 text-sm font-medium">Close</button></div>

        <section aria-labelledby="timer-h" className={`flex flex-col gap-3.5 rounded-xl border bg-[#0A0A0A] p-[22px] ${isBreak ? "border-accent" : "border-neutral-4"}`}>
          <div className="flex items-center justify-between font-mono text-[0.6875rem] tracking-[0.1em] text-[#8A8A8A]"><h2 id="timer-h" className="m-0 text-[0.6875rem] font-medium">{isBreak ? "BREAK" : "FOCUS BLOCK"}</h2><span className={block?.state === "running" ? "text-accent" : ""}>{block?.state === "running" ? "● RUNNING" : block?.state === "paused" ? "PAUSED" : offerBreak ? "DONE" : "READY"}</span></div>
          <div role="timer" aria-label={block ? `${isBreak ? "Break" : "Focus block"}, ${Math.floor(remaining / 60000)} minutes ${Math.ceil((remaining % 60000) / 1000)} seconds left` : "Timer not running"} className="font-mono text-[3.5rem] leading-none tracking-tight">{block ? fmt(remaining) : fmt(minutes * 60_000)}</div>
          <div className="flex gap-2">
            {block ? <button type="button" disabled={busy || formBusy} onClick={() => act(block.state === "paused" ? "resume" : "pause")} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">{block.state === "paused" ? "Resume" : "Pause"}</button>
              : <button type="button" disabled={busy || formBusy} onClick={() => startBlock("focus", minutes)} className="min-h-11 flex-1 rounded-md bg-accent px-3 py-3 font-semibold text-canvas">Start</button>}
            <button type="button" disabled={busy || !block} onClick={() => act("cancel")} className="min-h-11 rounded-md border border-neutral-4 px-4 py-3 disabled:opacity-50">Reset</button>
          </div>
          <div className="min-h-5 text-[0.8125rem] leading-normal text-[#E5E5E5]" data-testid="panel-announce">{announce}</div>
          {offerBreak && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => startBlock("break", 5)} className="min-h-11 flex-1 rounded-md border border-accent px-2.5 py-2.5 font-semibold">Start 5-min break</button>
              <button type="button" onClick={() => { setOfferBreak(false); setAnnounce("Break skipped."); }} className="min-h-11 rounded-md border border-neutral-4 px-3.5 text-[#B5B5B5]">Skip</button>
            </div>
          )}
          {step !== "plan" && msg && <p role="alert" className="text-[0.8125rem] text-[#F2A07B]">{msg}</p>}
        </section>

        <section aria-labelledby="checklist-h" className="flex flex-col gap-3 rounded-xl border border-neutral-4 p-[22px]">
          <h2 id="checklist-h" className="m-0 font-mono text-[0.6875rem] font-medium tracking-[0.1em] text-[#8A8A8A]">THIS SESSION</h2>
          <ol className="flex flex-col gap-3">
            {ORDER.map((id, i) => {
              const active = i === cur, done = i < cur;
              return <li key={id} className="flex items-center gap-2.5 text-sm"><span aria-hidden="true" className={`size-2.5 flex-none rounded-full border-[1.5px] ${done ? "border-accent bg-accent" : active ? "border-accent" : "border-[#8A8A8A]"}`} /><span className={done ? "text-[#B5B5B5] line-through" : active ? "" : "text-[#8A8A8A]"}>{LONG[id]}<span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span></span></li>;
            })}
          </ol>
        </section>

        <section aria-labelledby="partner-h" className="flex flex-col gap-2 rounded-xl border border-dashed border-neutral-4 p-[22px]">
          <div className="flex items-center justify-between"><h2 id="partner-h" className="m-0 text-sm font-semibold">Ask about this lesson</h2><span className="font-mono text-[0.6875rem] text-[#B5B5B5]">PLANNED</span></div>
          <p className="m-0 text-[0.8125rem] leading-normal text-[#B5B5B5]">An AI study partner limited to this lesson. Not in the pilot until we can test its answers.</p>
        </section>
          </aside>
        </Modal>
      )}
    </div>
  );
}
