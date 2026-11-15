"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { LessonToolbar } from "@/components/notebook";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { CodeCopy } from "./code-copy";
import { pageMap } from "./pages";
import { SectionListen } from "./section-listen";
import type { useReadAloud } from "./read-aloud";
import type { LessonPayload } from "../types";

/**
 * The paged reader, in parts, so the lesson page (review mode) and the study session's Focus step share ONE implementation:
 * `usePagedReader` holds the state and the page turn, the components below draw the toolbar, progress, article and Previous/Next.
 * The caller owns the NotebookPage: it passes `sheetRef` (the page that is cloned and turned) and `bookRef` (the `.book`
 * wrapper the turning leaf is added to), so the page stays mounted (and the opening animation plays once) however it is used.
 */
export const ARTICLE_ID = "lesson-article";
const TURN_MS = 680;

export const pill = buttonClass({ shape: "md", variant: "outline" });
const navBtn = "inline-flex min-h-12 items-center gap-2.5 rounded-md px-[18px] text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40";

const noSubscribe = () => () => {};
/** The learner app bar has a slot the reader fills with its read-aloud controls (Listen, Pause, Stop, Voice and speed). */
export const APP_BAR_SLOT_ID = "app-bar-reader-slot";
const storeKey = (lessonId: string) => `fx-lesson-page:${lessonId}`;
const readSaved = (lessonId: string): number | null => { try { const v = window.localStorage.getItem(storeKey(lessonId)); return v === null ? null : Number(v); } catch { return null; } };
const save = (lessonId: string, page: number) => { try { window.localStorage.setItem(storeKey(lessonId), String(page)); } catch { /* storage off: position is a convenience only */ } };

export type ReadAloud = ReturnType<typeof useReadAloud>;
/** The reader state the components draw from. The refs are NOT in it: the caller destructures `sheetRef`, `bookRef` and `liveRef` and attaches them itself. */
export type PagedReader = Omit<ReturnType<typeof usePagedReader>, "sheetRef" | "bookRef" | "liveRef">;

/** `lastLabel`: the text of the last page ("Check yourself", "Finish this lesson" or, in a session, "Takeaways"). `enabled`: arrow keys only turn pages while the reader is on screen. */
export function usePagedReader({ lesson, courseSlug, lastLabel, enabled = true, blocked = false }: { lesson: LessonPayload["lesson"]; courseSlug: string; lastLabel: string; enabled?: boolean; blocked?: boolean }) {
  const [drawer, setDrawer] = useState(false);
  const pages = useMemo(() => [
    { id: "outcomes", text: "What you will learn" },
    ...lesson.toc.filter((t) => t.level === 2).map((t) => ({ id: t.id, text: t.text })),
    { id: "finish-page", text: lastLabel },
  ], [lesson.toc, lastLabel]);
  const last = pages.length - 1;
  const posKey = `${courseSlug}/${lesson.slug}`;
  // false during SSR and hydration (the whole lesson is visible, so it reads as one scroll without JavaScript), then true.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [chosen, setChosen] = useState<number | null>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const turning = useRef<number | null>(null);

  /** Which page an element of the article belongs to: the number of `##` headings at or before it. */
  const pageOf = useCallback((el: Element | null): number | null => {
    if (!el) return null;
    if (el.closest("#outcomes")) return 0;
    if (el.closest("#finish-page")) return last;
    const article = document.getElementById(ARTICLE_ID);
    if (!article || !article.contains(el)) return null;
    let top: Element | null = el;
    while (top && top.parentElement !== article) top = top.parentElement;
    const kids = Array.from(article.children);
    const at = kids.indexOf(top as Element);
    return Math.min(pageMap(kids.map((c) => c.tagName))[at] ?? 0, last - 1);
  }, [last]);

  // First page: the #hash if it points into the lesson (a section link, a quiz "review this section" link), else the saved page.
  const initial = useMemo(() => {
    if (!ready || !enabled) return 0;
    const fromHash = window.location.hash ? pageOf(document.getElementById(decodeURIComponent(window.location.hash.slice(1)))) : null;
    const saved = readSaved(posKey);
    return fromHash ?? (saved !== null && Number.isInteger(saved) && saved >= 0 && saved <= last ? saved : 0);
  }, [ready, enabled, pageOf, posKey, last]);
  const page = chosen ?? initial;
  useEffect(() => {
    if (!enabled) return;
    const onHash = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      const p = pageOf(target);
      if (p !== null) { setChosen(p); requestAnimationFrame(() => target?.scrollIntoView({ block: "start" })); }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [pageOf, enabled]);

  // Show only the current page's part of the article.
  useEffect(() => {
    if (!enabled) return;
    const article = document.getElementById(ARTICLE_ID);
    if (!article) return;
    const kids = Array.from(article.children) as HTMLElement[];
    const map = pageMap(kids.map((c) => c.tagName));
    kids.forEach((c, i) => {
      c.hidden = ready && map[i] !== page;
      if (ready && c.tagName === "H2") {
        // The circle shows the lesson page number (page 1 is "What you will learn", so sections start at 2). CSS counters skip
        // `hidden` elements, so the number is written here instead.
        c.dataset.n = String(map[i]! + 1);
        // The highlighter sits behind the words only, so the Listen button after them stays on plain paper.
        if (!c.querySelector(":scope > .h2-label")) {
          const label = document.createElement("span");
          label.className = "h2-label";
          Array.from(c.childNodes).filter((nd) => !(nd instanceof HTMLElement && nd.classList.contains("section-listen"))).forEach((nd) => label.appendChild(nd));
          c.insertBefore(label, c.firstChild);
        }
      }
    });
  }, [enabled, ready, page, lesson.bodyHtml]);

  useEffect(() => { if (ready && enabled) save(posKey, page); }, [ready, enabled, page, posKey]);

  const go = useCallback((to: number) => {
    if (to < 0 || to > last || to === page) return;
    const sheet = sheetRef.current; const book = bookRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (sheet && book && turning.current === null) {
      // A decorative copy of the page being left. No ids (no duplicates), not focusable, hidden from assistive tech.
      const leaf = sheet.cloneNode(true) as HTMLElement;
      leaf.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
      leaf.removeAttribute("id");
      leaf.setAttribute("aria-hidden", "true");
      leaf.setAttribute("inert", "");
      const forward = to > page;
      leaf.classList.add("leaf", forward ? "leaf-next" : "leaf-under");
      if (!forward) sheet.classList.add("leaf-prev");
      if (reduce) leaf.classList.add("leaf-fade");
      book.appendChild(leaf);
      turning.current = window.setTimeout(() => { leaf.remove(); sheet.classList.remove("leaf-prev"); turning.current = null; }, reduce ? 200 : TURN_MS);
    }
    setChosen(to);
    const top = bookRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) bookRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    if (liveRef.current) liveRef.current.textContent = `Page ${to + 1} of ${pages.length}: ${pages[to]!.text}`;
  }, [last, page, pages]);

  // Arrow keys turn pages when focus is not in a field or a control that uses arrows, and no dialog (the Pages drawer) is open.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || drawer || blocked) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input,textarea,select,[contenteditable],[role=radiogroup],[role=slider],[role=dialog],[aria-modal=true]"))) return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page, enabled, drawer, blocked]);
  useEffect(() => () => { if (turning.current !== null) clearTimeout(turning.current); }, []);

  return { pages, page, last, ready, go, drawer, setDrawer, sheetRef, bookRef, liveRef, show: (i: number) => !ready || page === i, pageOf };
}

/** The pages outline (a list of buttons). */
export function Outline({ r, onPick }: { r: PagedReader; onPick?: () => void }) {
  return (
    <nav aria-label="Lesson pages">
      <ol className="space-y-1 text-sm">
        {r.pages.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => { r.go(i); onPick?.(); }} aria-current={i === r.page ? "page" : undefined}
              className={`flex min-h-11 w-full items-center gap-2 rounded px-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent ${i === r.page ? "bg-surface-2 font-medium" : ""}`}>
              <span className="w-5 flex-none font-mono text-xs text-fx-subtle">{i + 1}</span>{s.text}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The always-visible outline column of the lesson page (from the `expanded` width). */
export function OutlineAside({ r }: { r: PagedReader }) {
  return <aside className="hidden expanded:block"><div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto"><h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">In this lesson</h2><Outline r={r} /></div></aside>;
}

/**
 * Pages button + Listen / Pause / Resume + (More) Plain reading, Stop, Voice and speed, the read-aloud status, and the Pages drawer.
 * `outlineAlways`: the Pages button shows at every width (the session has no outline column; it uses the drawer).
 */
export function ReaderToolbar({ r, ra, sections, plain, onTogglePlain, outlineAlways = false, jumpLabel }: { r: PagedReader; ra: ReadAloud; sections: { id: string }[]; plain: boolean; onTogglePlain: () => void; outlineAlways?: boolean; jumpLabel?: string }) {
  const [more, setMore] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const { drawer, setDrawer, page, last } = r;
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setDrawer(false); opener.current?.focus(); }
      if (e.key === "Tab" && drawerRef.current) { // keep focus inside the modal drawer
        const f = drawerRef.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0]; const lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl?.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, setDrawer]);
  useEffect(() => {
    if (!more) return;
    const bar = () => moreBtn.current?.closest("[role=toolbar]");
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMore(false); moreBtn.current?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!bar()?.contains(e.target as Node)) setMore(false); };
    const onFocus = (e: FocusEvent) => { if (!bar()?.contains(e.target as Node)) setMore(false); };
    window.addEventListener("keydown", onKey); document.addEventListener("pointerdown", onDown); document.addEventListener("focusin", onFocus);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); document.removeEventListener("focusin", onFocus); };
  }, [more]);
  const close = () => { setDrawer(false); opener.current?.focus(); };
  const reading = ra.state !== "idle";
  // While a lesson is open the read-aloud controls live in the top navbar (the slot is rendered by the app bar). Without the slot
  // (the page outside the learner shell) they stay in this toolbar.
  const slot = useSyncExternalStore(noSubscribe, () => document.getElementById(APP_BAR_SLOT_ID), () => null);
  const listen = ra.supported && (
    <>
      {ra.state === "idle" && <button type="button" className={pill} onClick={() => ra.play(sections[page - 1]?.id ?? "all")}>{page > 0 && page < last ? <>Listen<span className="hidden medium:inline">&nbsp;to this page</span></> : <>Listen<span className="hidden medium:inline">&nbsp;to lesson</span></>}</button>}
      {ra.state === "playing" && <button type="button" className={pill} onClick={ra.pause}>Pause</button>}
      {ra.state === "paused" && <button type="button" className={pill} onClick={ra.resume}>Resume</button>}
    </>
  );
  const stop = ra.supported && <button type="button" className={pill} onClick={ra.stop} disabled={!reading}>Stop</button>;
  const voice = (align: "left" | "right") => ra.supported && (
    <details className="relative">
      <summary className={`${pill} cursor-pointer list-none`}>Voice and speed</summary>
      <div className={`z-10 mt-2 w-72 max-w-[80vw] rounded-lg border border-border bg-surface-1 p-3 shadow-lg medium:absolute ${align === "right" ? "medium:right-0" : "medium:left-0"}`}>
        <label className="block text-sm">Voice
          <select value={ra.voiceURI} onChange={(e) => ra.setVoiceURI(e.target.value)} disabled={ra.voices.length === 0} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-canvas px-2">
            {ra.voices.length === 0 && <option>Default voice</option>}
            {ra.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
          </select>
        </label>
        <label className="mt-3 block text-sm">Speed: {ra.rate.toFixed(1)}×
          <input type="range" min={0.6} max={1.6} step={0.1} value={ra.rate} onChange={(e) => ra.setRate(Number(e.target.value))} className="mt-2 block h-11 w-full" />
        </label>
      </div>
    </details>
  );
  return (
    <>
      {slot && ra.supported && createPortal(<>{listen}{reading && stop}<div className="hidden medium:block">{voice("right")}</div></>, slot)}
      <LessonToolbar>
        <button ref={opener} type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="outline-drawer" className={`${pill} ${outlineAlways ? "" : "expanded:hidden"}`}>Pages</button>
        {!slot && listen}
        {jumpLabel && <button type="button" className={pill} onClick={() => r.go(last)} disabled={page === last}>{jumpLabel}</button>}
        <button ref={moreBtn} type="button" aria-expanded={more} aria-controls="toolbar-more" onClick={() => setMore((o) => !o)} className={`${pill} medium:hidden`}>More</button>
        {/* Below 600px this is a dropdown (closed unless data-open="true"); from 600px up it is display: contents, so the controls sit inline. Never `hidden`. */}
        <div id="toolbar-more" data-open={more} className="toolbar-more">
          <button type="button" role="switch" aria-checked={plain} onClick={onTogglePlain} className={`${pill} ${plain ? "border-accent" : ""}`}>
            <span aria-hidden className={`relative inline-block h-5 w-9 rounded-full border ${plain ? "border-accent bg-accent/30" : "border-border bg-surface-2"}`}><span className={`absolute top-0.5 size-3.5 rounded-full bg-text-primary transition-[left] ${plain ? "left-[1.1rem]" : "left-0.5"}`} /></span>
            Plain reading
          </button>
          {!slot && stop}
          {/* In the navbar the voice menu is from 600px up; on a phone it stays here, in More. */}
          {slot ? <div className="medium:hidden">{voice("left")}</div> : voice("left")}
        </div>
        <p role="status" aria-live="polite" className={`basis-full text-sm ${ra.status ? "text-text-primary" : "sr-only"}`}>{ra.status || (ra.supported === false ? "Read-aloud is not supported in this browser." : "")}</p>
      </LessonToolbar>
      {ra.supported === false && <p className="mb-4 text-sm text-text-secondary">Your browser does not support read-aloud. The lesson text is unaffected; try a current desktop or mobile browser.</p>}
      {drawer && (
        <div className={`fixed inset-0 z-[70] ${outlineAlways ? "" : "expanded:hidden"}`} role="dialog" aria-modal="true" aria-label="Lesson pages" id="outline-drawer">
          <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/70" onClick={close} />
          <div ref={drawerRef} className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] overflow-y-auto border-r border-border bg-surface-1 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">In this lesson</h2><button type="button" autoFocus onClick={close} className="min-h-11 rounded-full px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Close</button></div>
            <Outline r={r} onPick={() => setDrawer(false)} />
          </div>
        </div>
      )}
    </>
  );
}

/** "PAGE x OF y" and the segmented bar. */
export function ReaderProgress({ r }: { r: PagedReader }) {
  if (!r.ready) return null;
  const { pages, page } = r;
  return (
    <nav aria-label="Lesson pages, progress" className="mb-3 flex flex-col gap-2.5">
      <div className="flex justify-between gap-2 font-mono text-xs text-text-secondary"><span>PAGE {page + 1} OF {pages.length}</span><span>{page < r.last ? `NEXT: ${pages[page + 1]!.text.toUpperCase()}` : "LAST PAGE"}</span></div>
      <ol aria-hidden="true" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}>
        {pages.map((p, i) => <li key={p.id}><span className={`block h-1.5 rounded-sm ${i < page ? "bg-accent-dim" : i === page ? "bg-accent" : "bg-neutral-4"}`} /></li>)}
      </ol>
    </nav>
  );
}

/** Previous / Next buttons and the page-turn announcement. */
export function ReaderNav({ r, liveRef }: { r: PagedReader; liveRef: RefObject<HTMLParagraphElement | null> }) {
  const { page, last, pages, go } = r;
  return (
    <>
      {r.ready && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => go(page - 1)} disabled={page === 0} className={`${navBtn} border border-neutral-4`}><ArrowLeftIcon /> Previous</button>
          <button type="button" onClick={() => go(page + 1)} disabled={page === last} className={`${navBtn} bg-accent font-semibold text-canvas`}>{page < last ? <>Next: {pages[page + 1]!.text} <ArrowRightIcon /></> : "You are on the last page"}</button>
        </div>
      )}
      <p ref={liveRef} aria-live="polite" className="sr-only" />
    </>
  );
}

/**
 * What goes inside the sheet's `<article>`: the outcomes, the lesson prose, and the last page (takeaways, capstone link, and
 * whatever `lastPageExtra` adds: the quiz and finish checklist on the lesson page, nothing in a session).
 */
export function ReaderArticle({ r, ra, data, lastPageExtra }: { r: PagedReader; ra: ReadAloud; data: LessonPayload; lastPageExtra?: ReactNode }) {
  const { lesson } = data;
  const hasMargin = lesson.bodyHtml.includes('class="margin-note"');
  const { show, page, ready, last } = r;
  return (
    <>
      <aside id="outcomes" aria-labelledby="outcomes-h" hidden={!show(0)} className="max-w-[70ch] scroll-mt-40 rounded border-l-4 border-accent bg-[var(--page-line)] p-4">
        <h2 id="outcomes-h" className="text-sm font-semibold">What you will learn</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">{lesson.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
        {(lesson.prerequisites.length > 0 || lesson.setupGuide) && (
          <>
            <h3 className="mt-4 text-sm font-semibold">Before you start</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[var(--page-text-2)]">
              {lesson.prerequisites.map((p) => <li key={p}>{p}</li>)}
              {lesson.setupGuide && <li><Link className="inline-flex min-h-11 items-center text-[var(--page-text)] underline underline-offset-4" href={routes.guideHref(lesson.setupGuide.slug)}>{lesson.setupGuide.title}</Link></li>}
            </ul>
          </>
        )}
      </aside>

      {/* Safe to inject: produced at publish time with markdown-it html:false (ADR-0013). */}
      <div id={ARTICLE_ID} className={`lesson-prose ${page === 0 || !ready ? "mt-8" : ""} ${hasMargin ? "has-margin" : ""}`} dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }} />
      <CodeCopy articleId={ARTICLE_ID} />
      <SectionListen articleId={ARTICLE_ID} ra={ra} />

      <div id="finish-page" hidden={!show(last)}>
        <section id="takeaways" aria-labelledby="takeaways-h" className="lesson-prose mt-10 scroll-mt-40 rounded border border-dashed border-[var(--page-field-border)] p-4">
          <h2 id="takeaways-h" className="!mt-0 text-lg font-semibold">Key takeaways</h2>
          <div dangerouslySetInnerHTML={{ __html: lesson.summaryHtml }} />
        </section>
        {lesson.milestones.length > 0 && (
          <p className="mt-6 text-sm text-[var(--page-text-2)]">Apply this to your capstone: {lesson.milestones.map((m, i) => <span key={m.key}>{i > 0 && ", "}<Link className="inline-flex min-h-11 items-center text-[var(--page-text)] underline underline-offset-4" href={m.href}>{m.title} milestone</Link></span>)}. The lesson stands on its own; this is optional practice.</p>
        )}
        {lastPageExtra && <div className="mt-8 space-y-8">{lastPageExtra}</div>}
      </div>
    </>
  );
}

/** Plain reading: saved on the account (follows the learner across devices); optimistic, reverts quietly on failure. */
export function usePlainReading(initial: boolean, onSaved: () => void, send: (plain: boolean) => Promise<boolean>) {
  const [plain, setPlain] = useState(initial);
  const toggle = async () => {
    const next = !plain; setPlain(next);
    if (!(await send(next))) setPlain(!next); else onSaved();
  };
  return { plain, toggle };
}

