"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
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
const storeKey = (lessonId: string) => `fx-lesson-page:${lessonId}`;
const readSaved = (lessonId: string): number | null => { try { const v = window.localStorage.getItem(storeKey(lessonId)); return v === null ? null : Number(v); } catch { return null; } };
const save = (lessonId: string, page: number) => { try { window.localStorage.setItem(storeKey(lessonId), String(page)); } catch { /* storage off: position is a convenience only */ } };

export type ReadAloud = ReturnType<typeof useReadAloud>;
/** The reader state the components draw from. The refs are NOT in it: the caller destructures `sheetRef`, `bookRef` and `liveRef` and attaches them itself. */
export type PagedReader = Omit<ReturnType<typeof usePagedReader>, "sheetRef" | "bookRef" | "liveRef">;

/** `lastLabel`: the text of the last page ("Check yourself", "Finish this lesson" or, in a session, "Takeaways"). `enabled`: arrow keys only turn pages while the reader is on screen. */
export function usePagedReader({ lesson, courseSlug, lastLabel, enabled = true, blocked = false }: { lesson: LessonPayload["lesson"]; courseSlug: string; lastLabel: string; enabled?: boolean; blocked?: boolean }) {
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

  // Arrow keys turn pages when focus is not in a field or a control that uses arrows, and no dialog is open.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || blocked) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input,textarea,select,[contenteditable],[role=radiogroup],[role=slider],[role=dialog],[aria-modal=true]"))) return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page, enabled, blocked]);
  useEffect(() => () => { if (turning.current !== null) clearTimeout(turning.current); }, []);

  return { pages, page, last, ready, go, sheetRef, bookRef, liveRef, show: (i: number) => !ready || page === i, pageOf };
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

