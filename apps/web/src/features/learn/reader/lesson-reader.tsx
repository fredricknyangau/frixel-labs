"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LessonToolbar, NotebookPanel, ProgressRing } from "@/components/notebook";
import { CodeCopy } from "./code-copy";
import { SectionListen } from "./section-listen";
import { useReadAloud } from "./read-aloud";
import type { LessonPayload } from "../types";

const KEY = "frixel.reading-mode";
const ARTICLE_ID = "lesson-article";

// Tiny external store for the reading-mode preference (localStorage can throw or be empty).
let memoryPlain = false;
const listeners = new Set<() => void>();
function subscribePlain(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
}
function readPlain(): boolean {
  try { return localStorage.getItem(KEY) === "plain"; } catch { return memoryPlain; }
}

const pill = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";

/**
 * Lesson reading surface (docs 02). Client component because of interaction only: plain-reading switch,
 * outline drawer, read-aloud, and the section tracker. The article itself is server-produced HTML.
 */
export function LessonReader({ data, assessmentSlot, finishSlot }: { data: LessonPayload; assessmentSlot: React.ReactNode; finishSlot: React.ReactNode }) {
  const { lesson } = data;
  const plain = useSyncExternalStore(subscribePlain, readPlain, () => false);
  const [drawer, setDrawer] = useState(false);
  const ra = useReadAloud(ARTICLE_ID);

  // The steps of a lesson, in reading order. Used by the outline, the toolbar and the ring.
  const steps = [
    { id: "outcomes", text: "What you will learn" },
    ...lesson.toc.filter((t) => t.level === 2).map((t) => ({ id: t.id, text: t.text })),
    { id: "takeaways", text: "Key takeaways" },
    ...(data.assessment ? [{ id: "quiz", text: "Check your understanding" }] : []),
    { id: "finish", text: "Finish this lesson" },
  ];
  const [current, setCurrent] = useState(0);
  const stepIds = steps.map((s) => s.id).join("|");
  useEffect(() => {
    const ids = stepIds.split("|");
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.35;
      let idx = 0;
      ids.forEach((id, i) => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= line) idx = i; });
      setCurrent(idx);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [stepIds]);

  const togglePlain = () => {
    try { localStorage.setItem(KEY, plain ? "notebook" : "plain"); } catch { memoryPlain = !plain; /* storage unavailable: keep it for this page view */ }
    listeners.forEach((l) => l());
  };
  const drawerRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setDrawer(false); opener.current?.focus(); }
      if (e.key === "Tab" && drawerRef.current) { // keep focus inside the modal drawer
        const f = drawerRef.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0]; const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const close = () => { setDrawer(false); opener.current?.focus(); };
  const outline = (
    <nav aria-label="Lesson outline">
      <ol className="space-y-1 text-sm">
        {steps.map((s, i) => (
          <li key={s.id}><a className={`flex min-h-11 items-center rounded px-2 hover:bg-surface-2 ${i === current ? "bg-surface-2 font-medium" : ""}`} aria-current={i === current ? "location" : undefined} href={`#${s.id}`} onClick={() => setDrawer(false)}>{s.text}</a></li>
        ))}
      </ol>
    </nav>
  );

  const reading = ra.state !== "idle";
  const sectionNow = steps[current]!;
  const hasMargin = lesson.bodyHtml.includes('class="margin-note"');

  return (
    <div data-reading={plain ? "plain" : "notebook"} className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
      <aside className="hidden lg:block"><div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto"><h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">In this lesson</h2>{outline}</div></aside>

      <div className="min-w-0">
        <NotebookPanel as="header" variant="ruled" className="mb-4 p-4 pl-12 sm:p-6 sm:pl-14">
          <p className="eyebrow">{data.course.title} · {data.module.title} · Lesson {lesson.position.index} of {lesson.position.total}</p>
          <h1 id="lesson-title" className="mt-3 text-h2 font-medium text-balance">{lesson.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ProgressRing value={current + 1} max={steps.length} label={`Step ${current + 1} of ${steps.length}: ${sectionNow.text}`} />
            <p className="text-sm text-text-secondary">About {lesson.estimatedMinutes} minutes (an estimate)</p>
          </div>
        </NotebookPanel>

        <LessonToolbar>
          <button ref={opener} type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="outline-drawer" className={`${pill} lg:hidden`}>Outline</button>
          <button type="button" role="switch" aria-checked={plain} onClick={togglePlain} className={`${pill} ${plain ? "border-accent" : ""}`}>
            <span aria-hidden className={`relative inline-block h-5 w-9 rounded-full border ${plain ? "border-accent bg-accent/30" : "border-border bg-surface-2"}`}><span className={`absolute top-0.5 size-3.5 rounded-full bg-text-primary transition-[left] ${plain ? "left-[1.1rem]" : "left-0.5"}`} /></span>
            Plain reading
          </button>
          {ra.supported && (
            <>
              {ra.state === "idle" && <button type="button" className={pill} onClick={() => ra.play("all")}>Listen to lesson</button>}
              {ra.state === "playing" && <button type="button" className={pill} onClick={ra.pause}>Pause</button>}
              {ra.state === "paused" && <button type="button" className={pill} onClick={ra.resume}>Resume</button>}
              <button type="button" className={pill} onClick={() => ra.play(steps.slice(0, current + 1).reverse().find((s) => lesson.toc.some((t) => t.id === s.id))?.id ?? "all")} disabled={reading}>Read this section</button>
              <button type="button" className={pill} onClick={ra.stop} disabled={!reading}>Stop</button>
              <details className="relative">
                <summary className={`${pill} cursor-pointer list-none`}>Voice and speed</summary>
                <div className="absolute left-0 z-10 mt-2 w-72 max-w-[80vw] rounded-lg border border-border bg-surface-1 p-3 shadow-lg">
                  <label className="block text-sm">Voice
                    <select value={ra.voiceURI} onChange={(e) => ra.setVoiceURI(e.target.value)} disabled={ra.voices.length === 0} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-canvas px-2">
                      {ra.voices.length === 0 && <option>Default voice</option>}
                      {ra.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                    </select>
                  </label>
                  <label className="mt-3 block text-sm">Speed: {ra.rate.toFixed(1)}×
                    <input type="range" min={0.6} max={1.6} step={0.1} value={ra.rate} onChange={(e) => ra.setRate(Number(e.target.value))} className="mt-2 block min-h-6 w-full" />
                  </label>
                </div>
              </details>
            </>
          )}
          <p className="ml-auto text-sm text-text-secondary">Section {current + 1} of {steps.length}</p>
          <p role="status" aria-live="polite" className={`basis-full text-sm ${ra.status ? "text-text-primary" : "sr-only"}`}>{ra.status || (ra.supported === false ? "Read-aloud is not supported in this browser." : "")}</p>
        </LessonToolbar>
        {ra.supported === false && <p className="mb-4 text-sm text-text-secondary">Your browser does not support read-aloud. The lesson text is unaffected; try a current desktop or mobile browser.</p>}

        {drawer && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Lesson outline" id="outline-drawer">
            <button type="button" aria-label="Close outline" tabIndex={-1} className="absolute inset-0 bg-black/70" onClick={close} />
            <div ref={drawerRef} className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] overflow-y-auto border-r border-border bg-surface-1 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">In this lesson</h2><button type="button" autoFocus onClick={close} className="min-h-11 rounded-full px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Close</button></div>
              {outline}
            </div>
          </div>
        )}

        <article className="reader-surface p-4 sm:p-8" aria-labelledby="lesson-title">
          <aside id="outcomes" aria-labelledby="outcomes-h" className="max-w-[70ch] scroll-mt-40 rounded border-l-4 border-accent bg-white/[0.03] p-4">
            <h2 id="outcomes-h" className="text-sm font-semibold">What you will learn</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">{lesson.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
            {(lesson.prerequisites.length > 0 || lesson.setupGuide) && (
              <>
                <h3 className="mt-4 text-sm font-semibold">Before you start</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-secondary">
                  {lesson.prerequisites.map((p) => <li key={p}>{p}</li>)}
                  {lesson.setupGuide && <li><Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={`/learn/guides/${lesson.setupGuide.slug}`}>Setup guide: {lesson.setupGuide.title}</Link></li>}
                </ul>
              </>
            )}
          </aside>

          {/* Safe to inject: produced at publish time with markdown-it html:false (ADR-0013). */}
          <div id={ARTICLE_ID} className={`lesson-prose mt-8 ${hasMargin ? "has-margin" : ""}`} dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }} />
          <CodeCopy articleId={ARTICLE_ID} />
          <SectionListen articleId={ARTICLE_ID} ra={ra} />

          <section id="takeaways" aria-labelledby="takeaways-h" className="lesson-prose mt-10 scroll-mt-40 rounded border border-dashed border-border p-4">
            <h2 id="takeaways-h" className="!mt-0 text-lg font-semibold">Key takeaways</h2>
            <div dangerouslySetInnerHTML={{ __html: lesson.summaryHtml }} />
          </section>
          {lesson.milestones.length > 0 && (
            <p className="mt-6 text-sm text-text-secondary">Apply this to your capstone: {lesson.milestones.map((m, i) => <span key={m.key}>{i > 0 && ", "}<Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={m.href}>{m.title} milestone</Link></span>)}. The lesson stands on its own; this is optional practice.</p>
          )}
        </article>

        <div className="mt-6 space-y-6">
          {assessmentSlot}
          {finishSlot}
        </div>
      </div>
    </div>
  );
}
