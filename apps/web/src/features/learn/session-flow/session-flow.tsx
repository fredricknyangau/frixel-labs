"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ARTICLE_ID, ReaderArticle, ReaderNav, ReaderProgress, usePagedReader, usePlainReading } from "@/features/learn/reader/paged";
import { ReadingTools } from "@/features/learn/reader/reading-tools";
import { useReadAloud } from "@/features/learn/reader/read-aloud";
import type { LessonPayload } from "@/features/learn/types";
import { Modal } from "@/features/learn/shell/modal";
import { useShell } from "@/features/learn/shell/shell-context";
import { useTimer } from "@/features/learn/shell/timer-context";
import { useMedium } from "@/features/learn/shell/use-media";
import { DurationControl } from "@/features/study/duration-control";
import { FOCUS, SESSION } from "@/features/study/lengths";
import { TimerPanel } from "./timer-panel";
import { ToolsPanel } from "./tools-panel";
import { lessonApiPath } from "@/lib/api-paths";
import { routes } from "@/lib/routes";
import { apiRead, rememberedSession, rememberSession } from "@/features/study/study-api";
import { shouldResync } from "@/features/study/focus-gate";
import type { Method, Session, SessionSteps } from "@/features/study/types";
import { apiSend } from "@/lib/client-api";
import { CheckIcon, LockIcon } from "@/components/ui/icons";
import { Button, buttonClass } from "@/components/ui/button";
import { HAND_TITLE } from "@/features/study/paper";
import { NotebookPage } from "@/components/notebook";

type Step = "plan" | "focus" | "check" | "reflect" | "done";
const ORDER: Exclude<Step, "done">[] = ["plan", "focus", "check", "reflect"];
const LABEL: Record<Step, string> = { plan: "Plan", focus: "Focus", check: "Check", reflect: "Reflect", done: "Done" };
const LONG: Record<Exclude<Step, "done">, string> = { plan: "Plan the goal and method", focus: "Focus block on the lesson", check: "End-of-lesson questions", reflect: "Journal line for next time" };
const NO_LESSON: LessonPayload["lesson"] = { id: "", code: null, slug: "", title: "", estimatedMinutes: 0, version: 0, lessonVersionId: "", outcomes: [], prerequisites: [], bodyHtml: "", summaryHtml: "", nextStepHtml: "", toc: [], reviewStatus: "", position: { index: 0, total: 0 }, setupGuide: null, milestones: [] };
const RATING_WORDS = ["Confusing", "Unclear in places", "OK", "Clear", "Very clear"];
const ink = "text-[var(--ink)]";
const primaryBtn = buttonClass({ shape: "md", size: "lg" });
const outlineBtn = buttonClass({ shape: "md", size: "lg", variant: "outline", surface: "paper" });

export type FlowProps = {
  initialStep: Step; lesson: { id: string; courseSlug: string; slug: string; title: string; code: string | null; bodyHtml: string; summaryHtml: string; hasQuiz: boolean };
  methods: Method[]; defaultMinutes: number; defaultBreak: number; defaultSession: number; lastFuzzyLine: string | null; initialNotes: { id: string; text: string }[];
  quizSlot: ReactNode; // the server-scored quiz (Assessment), rendered by the page
  /** The whole lesson payload (the paged reader needs its outline, outcomes and milestones); null for an own session. */
  lessonData: LessonPayload | null;
  /** The account's Plain reading setting. */
  plainInitial: boolean;
  /** Own session (slice E7): no lesson; the learner's own goal. Check has nothing to submit. */
  own?: boolean;
};

/** The study session (Session board): plan -> focus -> check -> reflect -> done. All timing, scoring and saving is on the server. */
export function SessionFlow({ initialStep, lesson, methods, defaultMinutes, defaultBreak, defaultSession, lastFuzzyLine, initialNotes, quizSlot, lessonData, plainInitial, own = false }: FlowProps) {
  const [step, setStep] = useState<Step>(initialStep);
  const [goal, setGoal] = useState("");
  const [attempt, setAttempt] = useState("");
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [sessionMinutes, setSessionMinutes] = useState(defaultSession);
  const [breakMinutes, setBreakMinutes] = useState(defaultBreak);
  const [durationsOk, setDurationsOk] = useState({ focus: true, session: true });
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionRef = useRef<string | null>(null);
  const [steps, setSteps] = useState<SessionSteps>({ plan: false, focus: false, check: false, reflect: false });
  const [msg, setMsg] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [notes, setNotes] = useState(initialNotes);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteErr, setNoteErr] = useState("");
  const [journal, setJournal] = useState({ learned: "", hard: "", next: "" });
  const [recap, setRecap] = useState<Session["recap"] | null>(null);
  const [lessonState, setLessonState] = useState<Session["lesson"]>(null); // where the lesson stands once the session is logged (the server decides)
  const [rating, setRating] = useState(0);
  const [understood, setUnderstood] = useState(false); // the Reflect box "I could explain this to someone"
  const [focusUnlocked, setFocusUnlocked] = useState(false); // the server's `unlocked.focus`; never derived on the client
  const [syncFailed, setSyncFailed] = useState(false);
  const { block, busy, start, clear, lastEnded } = useTimer();
  const { userId, toolsVisible, setToolsVisible, sheetOpen, setSheetOpen, setSession } = useShell();
  const medium = useMedium();
  const ra = useReadAloud(ARTICLE_ID);
  const router = useRouter();
  // The Focus step is the paged reader on THIS page's sheet (one NotebookPage for every step, so it opens once and stays mounted).
  const { sheetRef, bookRef, liveRef, ...reader } = usePagedReader({ lesson: lessonData?.lesson ?? NO_LESSON, courseSlug: lesson.courseSlug, lastLabel: "Takeaways", enabled: step === "focus" && !own && !!lessonData, blocked: sheetOpen });
  const { plain, toggle: togglePlain } = usePlainReading(plainInitial, () => router.refresh(), async (next) => (await apiSend("PUT", "/academy/me/preferences", { plainReading: next })).ok);
  const paged = step === "focus" && !own && !!lessonData;
  // "Viewed" means a Focus page was shown (not that the lesson page loaded): tell the server once, the first time the reader is on screen.
  const viewedSent = useRef(false);
  useEffect(() => {
    if (!paged || !reader.ready || viewedSent.current) return;
    viewedSent.current = true;
    void apiSend("POST", `${lessonApiPath(lesson.courseSlug, lesson.slug)}/progress`, { action: "viewed" });
  }, [paged, reader.ready, lesson.courseSlug, lesson.slug]);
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

  // Reload restores the session and the right step from the server (slice E7). Only an open session that matches this page
  // (the same lesson, or an own session on the own-session page) is picked up; anything else is left alone.
  useEffect(() => {
    let live = true;
    void (async () => {
      const remembered = rememberedSession(userId);
      if (!remembered) return;
      const r = await apiRead<Session>(`/academy/me/sessions/${remembered}`);
      if (!live || !r.ok || (r.data.status !== "planned" && r.data.status !== "active")) return;
      if (own ? r.data.lessonId !== null : r.data.lessonId !== lesson.id) return;
      sessionRef.current = remembered; setSessionId(remembered);
      setGoal(r.data.goalText); setSessionMinutes(r.data.plannedMinutes); setSteps(r.data.steps); setFocusUnlocked(r.data.unlocked.focus);
      if (r.data.method) setMethodId(r.data.method.id);
      setStep(r.data.step === "done" ? "reflect" : r.data.step);
    })();
    return () => { live = false; };
  }, [userId, own, lesson.id]);

  /** Re-read the session from the server: it alone says whether a focus block is complete (the check unlocks from this, never from a client flag). */
  const syncSession = useCallback(async (id: string) => {
    const r = await apiRead<Session>(`/academy/me/sessions/${id}`);
    if (!r.ok) { setSyncFailed(true); return false; }
    setSyncFailed(false); setSteps(r.data.steps); setFocusUnlocked(r.data.unlocked.focus); return true;
  }, []);
  // A focus block of THIS session just ended (timer, "I'm done", or already ended in another tab): ask the server, so the unlock shows
  // without a manual refresh. A block of another session never overwrites this screen's state.
  useEffect(() => {
    if (!shouldResync(lastEnded, sessionId)) return;
    let live = true;
    void (async () => { const ok = await syncSession(sessionId!); if (!live) return; if (!ok) setSyncFailed(true); })();
    return () => { live = false; };
  }, [lastEnded, sessionId, syncSession]);
  // Back on this tab after a while (a block may have been ended on another device): re-read the session, too.
  useEffect(() => {
    if (!sessionId) return;
    const onVisible = () => { if (document.visibilityState === "visible") void syncSession(sessionId); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [sessionId, syncSession]);

  async function ensureSession(): Promise<string | null> {
    if (sessionRef.current) return sessionRef.current;
    const r = await apiSend<{ id: string }>("POST", "/academy/me/sessions", { ...(own ? {} : { lessonId: lesson.id }), goalText: goal.trim().slice(0, 500), plannedMinutes: sessionMinutes, methodId: methodId || undefined });
    if (!r.ok) { setMsg(r.message ?? "Could not start the session. Check your connection."); return null; }
    sessionRef.current = r.data.id; setSessionId(r.data.id); rememberSession(userId, r.data.id); return r.data.id;
  }
  /** Ask the server to record a step. It decides: order and evidence are checked there, so a refusal explains what is missing. */
  async function markStep(name: keyof SessionSteps): Promise<boolean> {
    const id = await ensureSession();
    if (!id) return false;
    const r = await apiSend<Session>("POST", `/academy/me/sessions/${id}/steps/${name}`);
    if (!r.ok) { setMsg(r.message ?? "Could not save that step. Try again."); return false; }
    setSteps(r.data.steps); setFocusUnlocked(r.data.unlocked.focus); setMsg(""); return true;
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
  async function goFocus() {
    stopSpeech(); setMsg("");
    if (own && !goal.trim()) { setMsg("Write a goal for your session first."); return; }
    if (!(await markStep("plan"))) return;
    setStep("focus");
    if (!block && !(await startBlock("focus", minutes))) return;
  }
  /** Focus -> Check: the server needs a completed focus block (finish early counts). */
  async function goCheck() { stopSpeech(); if (await markStep("focus")) setStep("check"); }
  /** Check -> Reflect: the server needs a submitted lesson check (a wrong answer counts), or no check to submit. */
  async function goReflect() { if (await markStep("check")) setStep("reflect"); }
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
    if (!steps.reflect) {
      if (!(journal.learned.trim() || journal.hard.trim() || journal.next.trim())) { setFormBusy(false); setMsg("Write at least one journal line to finish."); return; }
      const j = await apiSend("POST", "/academy/me/journal", { sessionId: id, ...journal });
      if (!j.ok) { setFormBusy(false); setMsg(j.message ?? "Could not save your journal line. Your words are still here; try again."); return; }
      if (!(await markStep("reflect"))) { setFormBusy(false); return; }
    }
    const c = await apiSend<Session>("POST", `/academy/me/sessions/${id}/complete`, { understood: !own && understood });
    setFormBusy(false);
    if (!c.ok) { setMsg(c.message ?? "Could not log the session."); return; }
    setRecap(c.data.recap); setLessonState(c.data.lesson); clear(); rememberSession(userId, null); setStep("done");
  }
  async function rate(n: number) {
    if (!sessionId) return;
    const r = await apiSend("POST", `/academy/me/sessions/${sessionId}/clarity`, { rating: n });
    if (r.ok) setRating(n); else if (r.status === 409) setMsg("You already rated this session.");
  }

  /** Done screen: tick "I could explain this" after the fact. Same endpoint, same server rule; the answer says where the lesson stands. */
  async function confirmUnderstood() {
    if (!sessionId) return;
    const c = await apiSend<Session>("POST", `/academy/me/sessions/${sessionId}/complete`, { understood: true });
    if (c.ok) { setLessonState(c.data.lesson); setMsg(""); } else setMsg(c.message ?? "Could not update the lesson. Try again.");
  }
  /** After passing the quiz on the Done screen: ask the server where the lesson stands now. */
  async function refreshLesson() {
    if (!sessionId) return;
    const r = await apiRead<Session>(`/academy/me/sessions/${sessionId}`);
    if (r.ok) setLessonState(r.data.lesson);
  }

  /** A quiz "Re-read" link points at a lesson section (#id). The article is not on screen in Check, so go back to Focus and open that page. */
  function reviewLink(e: React.MouseEvent) {
    const a = (e.target as HTMLElement).closest("a[href^='#']");
    const id = a ? decodeURIComponent(a.getAttribute("href")!.slice(1)) : "";
    if (!id || !lessonData?.lesson.toc.some((t) => t.id === id)) return;
    e.preventDefault(); stopSpeech();
    window.history.replaceState(null, "", `#${id}`);
    setStep("focus");
    // The reader listens for hashchange once Focus is on screen: fire it after that render has committed.
    requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new HashChangeEvent("hashchange"))));
  }

  const unlocked = steps.focus || focusUnlocked;
  const cur = step === "done" ? 4 : ORDER.indexOf(step);
  // The first step not yet done is as far as the learner can go; earlier steps can be revisited, later ones are locked.
  const reach = ORDER.findIndex((k) => !steps[k]) === -1 ? 3 : ORDER.findIndex((k) => !steps[k]);
  const reachName = ORDER[reach]!;
  const eyebrow = { plan: "STEP 1 OF 4 · PLAN", focus: `STEP 2 OF 4 · FOCUS${method ? ` · ${method.name.toUpperCase()}` : ""}`, check: "STEP 3 OF 4 · CHECK", reflect: "STEP 4 OF 4 · REFLECT", done: "SESSION COMPLETE" }[step];
  const h1 = `${HAND_TITLE} m-0 leading-[72px]`;

  const tools = (
    <ToolsPanel
      timer={<TimerPanel minutes={minutes} formBusy={formBusy} step={step} msg={msg} onStart={() => startBlock("focus", minutes)} onStartBreak={() => startBlock("break", breakMinutes)} breakMinutes={breakMinutes} onBreakMinutes={setBreakMinutes} />}
      checklist={(
        <section aria-labelledby="checklist-h" className="flex flex-col gap-3 rounded-xl border border-neutral-4 p-5 medium:p-6">
          <h2 id="checklist-h" className="m-0 fx-mono-label font-medium text-fx-subtle">THIS SESSION</h2>
          <ol className="flex flex-col gap-3">
            {ORDER.map((id, i) => {
              const active = i === cur, done = steps[id];
              return <li key={id} className="flex items-center gap-2.5 text-sm"><span aria-hidden="true" className={`size-2.5 flex-none rounded-full border-[1.5px] ${done ? "border-accent bg-accent" : active ? "border-accent" : "border-fx-subtle"}`} /><span className={done ? "text-text-secondary line-through" : active ? "" : "text-fx-subtle"}>{LONG[id]}<span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span></span></li>;
            })}
          </ol>
        </section>
      )}
      reading={own || !lessonData ? null : <ReadingTools r={reader} ra={ra} sections={lessonData.lesson.toc.filter((t) => t.level === 2)} plain={plain} onTogglePlain={togglePlain} jumpLabel="Jump to takeaways" active={paged} />}
      notes={own || !lessonData ? null : { items: notes, lessonId: lesson.id, onChange: setNotes, draft: noteDraft, error: noteErr, onDraft: (v) => { setNoteDraft(v); setNoteErr(""); }, onAdd: addNote }}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-start gap-6 px-4 pb-16 pt-5 medium:px-5 medium:pt-7">
      <header className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-2.5 text-sm">
          <Link href={routes.mapHref()} className="inline-flex min-h-11 shrink-0 items-center text-text-secondary no-underline">Roadmap</Link><span aria-hidden="true" className="text-neutral-4">/</span>
          <span className="min-w-0 truncate" title={lesson.title}>{lesson.code ? `${lesson.code} ` : ""}{lesson.title}</span>
        </div>
        <div className="flex w-full flex-col gap-2 medium:w-auto medium:flex-row medium:items-center medium:gap-3">
          <nav aria-label="Session steps" className="w-full medium:w-auto">
            <p aria-hidden="true" className="mb-1.5 fx-mono-label text-fx-subtle medium:hidden">STEP {Math.min(cur + 1, 4)} OF 4</p>
            <ol className="flex gap-1.5 overflow-x-auto pb-1 medium:flex-wrap medium:overflow-visible medium:pb-0">
              {ORDER.map((id, i) => {
                const active = i === cur, done = steps[id], locked = i > reach && step !== "done";
                return (
                  <li key={id} className="contents">
                    <button type="button" aria-current={active ? "step" : undefined} aria-disabled={locked || step === "done" ? true : undefined} aria-describedby={locked ? `lock-${id}` : undefined}
                      onClick={() => { if (locked || step === "done") return; stopSpeech(); setStep(id); }}
                      className={`min-h-11 shrink-0 rounded-full border px-3.5 text-[0.8125rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:px-4 ${active ? "border-accent bg-accent font-semibold text-canvas" : `border-neutral-4 ${done ? "text-text-primary" : "text-text-secondary"} ${locked ? "cursor-not-allowed opacity-60" : ""}`}`}>
                      {done ? <CheckIcon className="mr-1 inline align-[-2px]" /> : locked ? <LockIcon className="mr-1 inline align-[-2px]" /> : null}{LABEL[id]}<span className="sr-only">{done ? " (done)" : active ? " (current)" : locked ? " (locked)" : ""}</span></button>
                    {locked && <span id={`lock-${id}`} className="sr-only">Finish {LABEL[reachName]} first</span>}
                  </li>
                );
              })}
            </ol>
          </nav>
          <button type="button" aria-haspopup="dialog" onClick={() => setSheetOpen(true)} className="inline-flex min-h-11 items-center justify-center rounded-full border border-neutral-4 px-4 text-[0.8125rem] font-medium text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:hidden">Tools</button>
          <button type="button" aria-expanded={toolsVisible} aria-controls="session-tools" onClick={() => setToolsVisible(!toolsVisible)}
            className="hidden min-h-11 items-center rounded-full border border-neutral-4 px-4 text-[0.8125rem] font-medium text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:inline-flex">
            {toolsVisible ? "Hide tools" : "Show tools"}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} data-reading={plain ? "plain" : "notebook"} className="min-w-0 flex-[999_1_600px] focus:outline-none">
        {paged && <ReaderProgress r={reader} />}
        <div ref={bookRef} className="book scroll-mt-32">
        <NotebookPage ref={sheetRef} as="div" className="sheet min-h-[760px]">
          <p className="fx-mono-label" style={{ color: "var(--ink-soft)" }}>{eyebrow}</p>

          {step === "plan" && (
            <div className="flex flex-col">
              <h1 className={h1}>Today&rsquo;s plan</h1>
              {!own && <p className="m-0 text-sm"><Link href={routes.ownSessionHref()} className="inline-flex min-h-11 items-center underline underline-offset-4">Start my own session instead</Link></p>}
              <label className="flex flex-col text-[0.9375rem]">Goal for this session
                <input type="text" value={goal} maxLength={500} onChange={(e) => setGoal(e.target.value)} placeholder="Turn a vague instruction into one I can check." className={`hand min-h-11 border-0 border-b-[1.5px] border-dashed border-[var(--ink-soft)] bg-transparent p-0 text-[1.625rem] leading-9 ${ink}`} />
              </label>
              <div id="method-label" className="mt-7 text-[0.9375rem]">How do you want to study it today?</div>
              <div role="group" aria-labelledby="method-label" className="my-2 mb-6 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3 leading-snug">
                {methods.map((m) => (
                  <button key={m.id} type="button" aria-pressed={methodId === m.id} onClick={() => setMethodId(m.id)} className={`min-h-[72px] rounded-lg border-[1.5px] px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${methodId === m.id ? "border-[var(--ink)] bg-accent text-canvas" : "border-[var(--ink-soft)] bg-[var(--card)] text-[var(--ink)]"}`}>
                    <span className="block text-[0.9375rem] font-semibold">{m.name}</span><span className={`mt-1 block text-[0.8125rem] ${methodId === m.id ? "text-canvas" : "text-[var(--ink-soft)]"}`}>{m.howTo}</span>
                  </button>
                ))}
              </div>
              <div className="mb-7 mt-2 flex flex-col gap-5 leading-snug">
                <DurationControl tone="paper" label="Focus block length" value={minutes} onChange={setMinutes} range={FOCUS} onValid={(ok) => setDurationsOk((d) => ({ ...d, focus: ok }))} />
                <DurationControl tone="paper" label="Planned session length" value={sessionMinutes} onChange={setSessionMinutes} range={SESSION} onValid={(ok) => setDurationsOk((d) => ({ ...d, session: ok }))} />
              </div>
              {lastFuzzyLine && <p className="hand text-[1.375rem]" style={{ color: "var(--ink-soft)" }}>From your last journal: “{lastFuzzyLine}”</p>}
              <div className="mt-6 leading-snug"><Button shape="md" size="lg" type="button" disabled={busy || formBusy || !durationsOk.focus || !durationsOk.session} onClick={goFocus}>Start focus block</Button></div>
              <p role="alert" className="mt-3 text-sm font-semibold note-red">{msg}</p>
            </div>
          )}

          {step === "focus" && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className={h1}>{own ? "Your own session" : lesson.title}</h1>
              </div>
              {method?.slug === "practice-first" && (!paged || !reader.ready || reader.page === 0) && (
                <div className="my-3 rounded-lg border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--card)] px-4 py-3 leading-normal">
                  <p className="hand text-2xl font-bold">Try it first</p>
                  <label className="flex flex-col gap-1.5 text-sm">Before you read: how would you do what this lesson teaches? Write your attempt. (It stays on this page; nothing is scored.)
                    <textarea rows={2} value={attempt} onChange={(e) => setAttempt(e.target.value)} className="resize-y rounded-md border border-[var(--ink-soft)] bg-[var(--card)] p-2.5 text-[var(--ink)]" />
                  </label>
                </div>
              )}
              {own ? (
                <section aria-labelledby="own-goal-h" className="mt-3 flex flex-col gap-2">
                  <h2 id="own-goal-h" className="hand m-0 text-[1.75rem] font-bold">Your goal</h2>
                  <p className="hand m-0 text-2xl">{goal || "Your own session"}</p>
                  <p className="text-sm" style={{ color: "var(--ink-soft)" }}>Study in your own way. When the block is done, check in and write one journal line.</p>
                </section>
              ) : (<>
              {lessonData && <article aria-label={lesson.title} id="session-lesson"><ReaderArticle r={reader} ra={ra} data={lessonData} /></article>}

              </>)}
              <div className="mt-7 leading-snug">
                <Button shape="md" size="lg" type="button" disabled={formBusy || !unlocked} onClick={goCheck}>{own ? "I\u2019ve finished, check me" : "I\u2019ve read it, check me"}</Button>
                {!unlocked && <p className="mt-2 text-[0.8125rem]" style={{ color: "var(--ink-soft)" }}>Finish your focus block first (or press &ldquo;I&rsquo;m done&rdquo; in the timer). It unlocks the check.</p>}
                {syncFailed && sessionId && <p role="alert" className="mt-2 text-sm font-semibold note-red">We could not confirm your focus block with the server. <button type="button" className="underline" onClick={() => void syncSession(sessionId)}>Try again</button></p>}
                <p role="alert" className="mt-2 text-sm font-semibold note-red">{msg}</p>
              </div>
            </div>
          )}

          {step === "check" && (
            <div className="flex flex-col gap-4" onClick={reviewLink}>
              <h1 className={h1}>Check yourself</h1>
              {lesson.hasQuiz && !own
                ? <div className="leading-normal">{quizSlot}<p className="mt-3 text-[0.8125rem]" style={{ color: "var(--ink-soft)" }}>Submit your answers to unlock the next step. You do not have to pass: a wrong answer shows the explanation and you can try again.</p></div>
                : <p className="text-[0.9375rem]">No check for this session. Go on to your journal line.</p>}
              <div className="leading-snug"><Button shape="md" size="lg" type="button" disabled={formBusy} onClick={goReflect}>Write my journal line</Button></div>
              <p role="alert" className="text-sm font-semibold note-red">{msg}</p>
            </div>
          )}

          {step === "reflect" && (
            <div className="flex flex-col">
              <h1 className={h1}>Journal</h1>
              {([["learned", "What clicked today?", 2], ["hard", "What’s still fuzzy?", 2], ["next", "Next session I’ll start with…", 1]] as const).map(([k, label, rows], i) => (
                <label key={k} className={`flex flex-col text-[0.9375rem] ${i ? "mt-[18px]" : ""}`}>{label}
                  <textarea rows={rows} maxLength={2000} value={journal[k]} onChange={(e) => setJournal((j) => ({ ...j, [k]: e.target.value }))} className={`hand resize-none border-0 border-b-[1.5px] border-dashed border-[var(--ink-soft)] bg-transparent p-0 text-2xl leading-9 ${ink}`} />
                </label>
              ))}
              {!own && lessonData && (
                <label className="mt-6 flex min-h-11 items-start gap-3 text-[0.9375rem]">
                  <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-1 size-5 flex-none accent-[var(--ink)]" />
                  <span>I could explain this to someone.<span className="block text-[0.8125rem] leading-normal" style={{ color: "var(--ink-soft)" }}>This marks the lesson as understood. Leave it unticked if it is still fuzzy.</span></span>
                </label>
              )}
              <p className="mt-3 text-[0.8125rem] leading-normal" style={{ color: "var(--ink-soft)" }}>Your last line opens the plan step of your next session. Only you can read your journal.</p>
              <div className="mt-6 leading-snug"><Button shape="md" size="lg" type="button" disabled={busy || formBusy} onClick={logSession}>Log this session</Button></div>
              <p role="alert" className="mt-3 text-sm font-semibold note-red">{msg}</p>
            </div>
          )}

          {step === "done" && (
            <div className="flex flex-col">
              <div className="flex items-center gap-3"><h1 className={h1}>Session logged</h1><CheckIcon size={32} className="text-[var(--ink)]" /></div>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 text-base">
                <dt className="text-[var(--ink-soft)]">Method</dt><dd className="m-0 font-semibold">{method?.name ?? "Not chosen"}</dd>
                <dt className="text-[var(--ink-soft)]">Focus</dt><dd className="m-0 font-semibold">{recap?.focusMinutes ?? 0} {recap?.focusMinutes === 1 ? "minute" : "minutes"}</dd>
                <dt className="text-[var(--ink-soft)]">Quiz</dt><dd className="m-0 font-semibold">{recap?.quiz ? `best ${recap.quiz.bestPercent}% in ${recap.quiz.attempts} ${recap.quiz.attempts === 1 ? "attempt" : "attempts"}` : "none taken"}</dd>
                <dt className="text-[var(--ink-soft)]">My notes</dt><dd className="m-0 font-semibold">{notes.length}</dd>
                {lessonState && <><dt className="text-[var(--ink-soft)]">Lesson</dt><dd className="m-0 font-semibold" data-testid="lesson-status">{lessonState.completed ? "Completed" : "Not completed yet"}</dd></>}
              </dl>
              {lessonState && !lessonState.completed && (
                <div className="mt-3 flex flex-col gap-3 text-base" data-testid="finish-prompt">
                  {!lessonState.understood ? (
                    <>
                      <span className="text-sm text-[var(--ink-soft)]">This lesson is still open. It completes once you confirm you understand it{lesson.hasQuiz ? " and pass the quiz" : ""}.</span>
                      <Button shape="md" type="button" variant="outline" surface="paper" onClick={confirmUnderstood} className="self-start">I could explain this to someone</Button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm text-[var(--ink-soft)]">You confirmed you understand it. The lesson is still open because the quiz is not passed yet: take it again below.</span>
                      {quizSlot}
                      <Button shape="md" type="button" variant="outline" surface="paper" onClick={refreshLesson} className="self-start">Update lesson status</Button>
                    </>
                  )}
                </div>
              )}
              <p className="hand mt-3 text-2xl" style={{ color: "var(--ink-soft)" }}>Questions you missed will come back in your review queue.</p>
              <fieldset className="mt-6 border-0 p-0 leading-snug">
                <legend className="mb-2.5 p-0 text-[0.9375rem] font-semibold">How clear was this lesson?</legend>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={rating === n} aria-label={`${n} of 5, ${RATING_WORDS[n - 1]}`} disabled={rating !== 0} onClick={() => rate(n)} className={`h-12 w-[52px] rounded-md border-[1.5px] border-[var(--ink)] text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${rating === n ? "bg-[var(--ink)] text-[var(--paper)]" : "bg-transparent text-[var(--ink)]"}`}>{n}</button>)}
                </div>
                <div className="mt-1.5 flex max-w-[296px] justify-between text-xs text-[var(--ink-soft)]"><span>Confusing</span><span>Very clear</span></div>
                <p role="status" className="mt-2 min-h-5 text-sm">{rating ? "Thanks. This goes to the Academy team." : msg}</p>
              </fieldset>
              <div className="mt-5 flex flex-wrap gap-3 leading-snug">
                {lessonData?.next && (lessonState?.completed || lessonData.next.state !== "locked") && <Link href={routes.lessonHref(lesson.courseSlug, lessonData.next.slug)} className={`${primaryBtn} no-underline`}>Next: {lessonData.next.title}</Link>}
                {lessonData?.previous && <Link href={routes.lessonHref(lesson.courseSlug, lessonData.previous.slug)} className={`${outlineBtn} no-underline`}>Previous: {lessonData.previous.title}</Link>}
                {!own && <Link href={routes.courseHref(lesson.courseSlug)} className={`${outlineBtn} no-underline`}>Course roadmap</Link>}
                <Link href={routes.studyHref()} className={`${outlineBtn} no-underline`}>Plan the next session</Link>
                <Link href={routes.learnHref()} className={`${outlineBtn} no-underline`}>Back to dashboard</Link>
              </div>
            </div>
          )}
        </NotebookPage>
        </div>
        {paged && <ReaderNav r={reader} liveRef={liveRef} />}
      </main>

      {medium ? (
        <aside id="session-tools" tabIndex={-1} aria-label="Session tools" hidden={!toolsVisible} className="hidden min-w-0 flex-[1_1_280px] flex-col gap-4 focus:outline-none medium:sticky medium:top-[calc(var(--app-bar-h)+1rem)] medium:flex medium:max-h-[calc(100dvh-var(--app-bar-h)-2rem)] medium:overflow-y-auto medium:[&[hidden]]:hidden">
          {tools}
        </aside>
      ) : (
        <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} label="Session tools" variant="sheet">
          <aside id="session-tools" aria-label="Session tools" className="flex flex-col gap-4 p-4">
            <div className="flex items-center justify-between"><span aria-hidden="true" className="h-1 w-10 rounded-full bg-neutral-4" /><button type="button" autoFocus onClick={() => setSheetOpen(false)} className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-4 text-sm font-medium">Close</button></div>
            {tools}
          </aside>
        </Modal>
      )}
    </div>
  );
}
