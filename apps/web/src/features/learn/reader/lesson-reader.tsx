"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CodeCopy } from "./code-copy";
import { ReadAloud } from "./read-aloud";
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

/**
 * Lesson reading surface. Client component only because of interaction:
 * the plain-reading toggle (remembered in localStorage, wrapped in try/catch
 * because storage can be unavailable) and the mobile outline drawer.
 */
export function LessonReader({ data, progressSlot, assessmentSlot }: { data: LessonPayload; progressSlot: React.ReactNode; assessmentSlot: React.ReactNode }) {
  const { lesson } = data;
  const plain = useSyncExternalStore(subscribePlain, readPlain, () => false);
  const [drawer, setDrawer] = useState(false);

  const togglePlain = () => {
    try { localStorage.setItem(KEY, plain ? "notebook" : "plain"); } catch { memoryPlain = !plain; /* storage unavailable: keep it for this page view */ }
    listeners.forEach((l) => l());
  };
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const outline = (
    <nav aria-label="Lesson outline">
      <ol className="space-y-1 text-sm">
        <li><a className="block min-h-11 rounded px-2 py-2.5 hover:bg-surface-2" href="#outcomes" onClick={() => setDrawer(false)}>Outcomes</a></li>
        {lesson.toc.filter((t) => t.level === 2).map((t) => (
          <li key={t.id}><a className="block min-h-11 rounded px-2 py-2.5 hover:bg-surface-2" href={`#${t.id}`} onClick={() => setDrawer(false)}>{t.text}</a></li>
        ))}
        <li><a className="block min-h-11 rounded px-2 py-2.5 hover:bg-surface-2" href="#takeaways" onClick={() => setDrawer(false)}>Key takeaways</a></li>
        {data.assessment && <li><a className="block min-h-11 rounded px-2 py-2.5 hover:bg-surface-2" href="#quiz-h" onClick={() => setDrawer(false)}>Quiz</a></li>}
        <li><a className="block min-h-11 rounded px-2 py-2.5 hover:bg-surface-2" href="#next-step" onClick={() => setDrawer(false)}>Next step</a></li>
      </ol>
    </nav>
  );

  return (
    <div data-reading={plain ? "plain" : "notebook"} className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      {/* Desktop: sticky outline. Mobile: a drawer opened by a button. */}
      <aside className="hidden lg:block"><div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto"><h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">In this lesson</h2>{outline}</div></aside>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="outline-drawer" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Outline</button>
          <button type="button" onClick={togglePlain} aria-pressed={plain} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Plain reading: {plain ? "on" : "off"}</button>
        </div>

        {drawer && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Lesson outline" id="outline-drawer">
            <button type="button" aria-label="Close outline" className="absolute inset-0 bg-black/70" onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] overflow-y-auto border-r border-border bg-surface-1 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">In this lesson</h2><button type="button" autoFocus onClick={() => setDrawer(false)} className="min-h-11 rounded-full px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Close</button></div>
              {outline}
            </div>
          </div>
        )}

        <article className="reader-surface p-4 sm:p-8" aria-labelledby="lesson-title">
          <p className="eyebrow">{data.course.title} · {data.module.title}</p>
          <h1 id="lesson-title" className="mt-3 text-h2 font-medium text-balance">{lesson.title}</h1>
          <p className="mt-2 text-sm text-text-secondary">About {lesson.estimatedMinutes} minutes (an estimate)</p>

          {/* The "margin note": outcomes and prerequisites sit apart from the running text. */}
          <aside id="outcomes" aria-labelledby="outcomes-h" className="mt-6 max-w-[70ch] rounded border-l-4 border-accent bg-white/[0.03] p-4 scroll-mt-24">
            <h2 id="outcomes-h" className="text-sm font-semibold">What you will learn</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">{lesson.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
            {lesson.prerequisites.length > 0 && (<><h3 className="mt-4 text-sm font-semibold">Before you start</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-secondary">{lesson.prerequisites.map((p) => <li key={p}>{p}</li>)}</ul></>)}
          </aside>

          {/* Safe to inject: produced at publish time with markdown-it html:false (ADR-0013). */}
          <div id={ARTICLE_ID} className="lesson-prose mt-8" dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }} />
          <CodeCopy articleId={ARTICLE_ID} />

          <section id="takeaways" aria-labelledby="takeaways-h" className="lesson-prose mt-10 scroll-mt-24 rounded border border-dashed border-border p-4">
            <h2 id="takeaways-h" className="!mt-0 text-lg font-semibold">Key takeaways</h2>
            <div dangerouslySetInnerHTML={{ __html: lesson.summaryHtml }} />
          </section>
        </article>

        <div className="mt-6 space-y-6">
          <ReadAloud articleId={ARTICLE_ID} toc={lesson.toc} />
          {assessmentSlot}
          {progressSlot}
          <section id="next-step" aria-labelledby="next-h" className="lesson-prose scroll-mt-24 rounded-lg border border-border bg-surface-1 p-4">
            <h2 id="next-h" className="!mt-0 text-lg font-semibold">Next step</h2>
            <div dangerouslySetInnerHTML={{ __html: lesson.nextStepHtml }} />
            <div className="mt-4 flex flex-wrap gap-3 not-prose">
              {data.previous && <Link className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm" href={`/learn/courses/${data.course.slug}/${data.previous.slug}`}>← {data.previous.title}</Link>}
              {data.next && (data.next.state === "locked"
                ? <span className="inline-flex min-h-11 items-center rounded-full border border-dashed border-border px-4 text-sm text-text-secondary">{data.next.title} (locked until this lesson is completed)</span>
                : <Link className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-medium text-canvas" href={`/learn/courses/${data.course.slug}/${data.next.slug}`}>{data.next.title} →</Link>)}
              <Link className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm" href={`/learn/courses/${data.course.slug}`}>Course outline</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
