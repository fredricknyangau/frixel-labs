"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { apiSend } from "@/lib/client-api";
import { LessonToolbar, NotebookPanel, ProgressRing } from "@/components/notebook";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import { CodeCopy } from "./code-copy";
import { pageMap } from "./pages";
import { SectionListen } from "./section-listen";
import { useReadAloud } from "./read-aloud";
import type { LessonPayload } from "../types";

const ARTICLE_ID = "lesson-article";
const TURN_MS = 680;

const pill = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";
const navBtn = "inline-flex min-h-12 items-center gap-2.5 rounded-md px-[18px] text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40";

const noSubscribe = () => () => {};
const storeKey = (lessonId: string) => `fx-lesson-page:${lessonId}`;
const readSaved = (lessonId: string): number | null => { try { const v = window.localStorage.getItem(storeKey(lessonId)); return v === null ? null : Number(v); } catch { return null; } };
const save = (lessonId: string, page: number) => { try { window.localStorage.setItem(storeKey(lessonId), String(page)); } catch { /* storage off: position is a convenience only */ } };

/**
 * Lesson reader, one section per page (journey v2). Page 0 is "What you will learn" plus any text before the first `##`;
 * each `##` section is a page; the last page holds the takeaways, the quiz and the finish checklist.
 *
 * The article is ONE server-produced HTML string (ADR-0013), rendered whole so read-aloud, code copy and section links keep
 * working; pages are shown by setting `hidden` on its top-level children. Without JavaScript nothing is hidden and the lesson
 * reads as one scroll. Next turns the page like a book (a copy of the old page lifts from the right edge over the spine);
 * Previous turns it back. Reduced motion gets a short fade. The page is saved on this device per lesson.
 */
export function LessonReader({ data, assessmentSlot, finishSlot, plainInitial }: { data: LessonPayload; assessmentSlot: React.ReactNode; finishSlot: React.ReactNode; plainInitial: boolean }) {
  const { lesson } = data;
  const router = useRouter();
  const [plain, setPlain] = useState(plainInitial); // saved on the account, so it follows the learner across devices
  const [drawer, setDrawer] = useState(false);
  const [more, setMore] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const ra = useReadAloud(ARTICLE_ID);

  const sections = lesson.toc.filter((t) => t.level === 2);
  const hasQuiz = !!data.assessment;
  const pages = useMemo(() => [
    { id: "outcomes", text: "What you will learn" },
    ...lesson.toc.filter((t) => t.level === 2).map((t) => ({ id: t.id, text: t.text })),
    { id: "finish-page", text: hasQuiz ? "Check yourself" : "Finish this lesson" },
  ], [lesson.toc, hasQuiz]);
  const last = pages.length - 1;
  const posKey = `${data.course.slug}/${lesson.slug}`;
  // false during SSR and hydration (the whole lesson is visible, so it reads as one scroll without JavaScript), then true.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [chosen, setChosen] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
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
    if (!ready) return 0;
    const fromHash = window.location.hash ? pageOf(document.getElementById(decodeURIComponent(window.location.hash.slice(1)))) : null;
    const saved = readSaved(posKey);
    return fromHash ?? (saved !== null && Number.isInteger(saved) && saved >= 0 && saved <= last ? saved : 0);
  }, [ready, pageOf, posKey, last]);
  const page = chosen ?? initial;
  useEffect(() => {
    const onHash = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      const p = pageOf(target);
      if (p !== null) { setChosen(p); requestAnimationFrame(() => target?.scrollIntoView({ block: "start" })); }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [pageOf]);

  // Show only the current page's part of the article.
  useEffect(() => {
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
  }, [ready, page, lesson.bodyHtml]);

  useEffect(() => { if (ready) save(posKey, page); }, [ready, page, posKey]);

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

  // Arrow keys turn pages when focus is not in a field or a control that uses arrows.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input,textarea,select,[contenteditable],[role=radiogroup],[role=slider]"))) return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page]);
  useEffect(() => () => { if (turning.current !== null) clearTimeout(turning.current); }, []);

  const togglePlain = async () => {
    const next = !plain; setPlain(next);
    const r = await apiSend("PUT", "/academy/me/preferences", { plainReading: next });
    if (!r.ok) setPlain(!next); else router.refresh();
  };
  const drawerRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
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
  }, [drawer]);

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
  const outline = (
    <nav aria-label="Lesson pages">
      <ol className="space-y-1 text-sm">
        {pages.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => { go(i); setDrawer(false); }} aria-current={i === page ? "page" : undefined}
              className={`flex min-h-11 w-full items-center gap-2 rounded px-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent ${i === page ? "bg-surface-2 font-medium" : ""}`}>
              <span className="w-5 flex-none font-mono text-xs text-fx-subtle">{i + 1}</span>{s.text}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );

  const reading = ra.state !== "idle";
  const now = pages[page]!;
  const hasMargin = lesson.bodyHtml.includes('class="margin-note"');
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).replaceAll("/", " / ");
  const show = (i: number) => !ready || page === i; // before hydration everything shows (no-JS reads as one scroll)

  return (
    <div data-reading={plain ? "plain" : "notebook"} data-paged={ready ? "true" : undefined} className="expanded:grid expanded:grid-cols-[14rem_minmax(0,1fr)] expanded:gap-8">
      <aside className="hidden expanded:block"><div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto"><h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">In this lesson</h2>{outline}</div></aside>

      <div className="min-w-0">
        <NotebookPanel as="header" variant="ruled" className="mb-4 p-4 pl-12 sm:p-6 sm:pl-14">
          <p className="eyebrow"><span className="medium:hidden">Lesson {lesson.position.index} of {lesson.position.total}</span><span className="hidden medium:inline">{data.course.title} · {data.module.title} · Lesson {lesson.position.index} of {lesson.position.total}</span></p>
          <h1 id="lesson-title" className="fx-title mt-3">{lesson.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ProgressRing value={page + 1} max={pages.length} label={`Page ${page + 1} of ${pages.length}: ${now.text}`} />
            <p className="text-sm text-text-secondary">About {lesson.estimatedMinutes} minutes (an estimate)</p>
          </div>
        </NotebookPanel>

        <LessonToolbar>
          <button ref={opener} type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="outline-drawer" className={`${pill} expanded:hidden`}>Pages</button>
          {ra.supported && (
            <>
              {ra.state === "idle" && <button type="button" className={pill} onClick={() => ra.play(sections[page - 1]?.id ?? "all")}>{page > 0 && page < last ? <>Listen<span className="hidden medium:inline">&nbsp;to this page</span></> : <>Listen<span className="hidden medium:inline">&nbsp;to lesson</span></>}</button>}
              {ra.state === "playing" && <button type="button" className={pill} onClick={ra.pause}>Pause</button>}
              {ra.state === "paused" && <button type="button" className={pill} onClick={ra.resume}>Resume</button>}
            </>
          )}
          <button ref={moreBtn} type="button" aria-expanded={more} aria-controls="toolbar-more" onClick={() => setMore((o) => !o)} className={`${pill} medium:hidden`}>More</button>
          {/* Below 600px this is a dropdown (closed unless data-open="true"); from 600px up it is display: contents, so the controls sit inline. Never `hidden`. */}
          <div id="toolbar-more" data-open={more} className="toolbar-more">
            <button type="button" role="switch" aria-checked={plain} onClick={togglePlain} className={`${pill} ${plain ? "border-accent" : ""}`}>
              <span aria-hidden className={`relative inline-block h-5 w-9 rounded-full border ${plain ? "border-accent bg-accent/30" : "border-border bg-surface-2"}`}><span className={`absolute top-0.5 size-3.5 rounded-full bg-text-primary transition-[left] ${plain ? "left-[1.1rem]" : "left-0.5"}`} /></span>
              Plain reading
            </button>
            {ra.supported && (
              <>
                <button type="button" className={pill} onClick={ra.stop} disabled={!reading}>Stop</button>
                <details className="relative">
                  <summary className={`${pill} cursor-pointer list-none`}>Voice and speed</summary>
                  <div className="z-10 mt-2 w-72 max-w-[80vw] rounded-lg border border-border bg-surface-1 p-3 shadow-lg medium:absolute medium:left-0">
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
              </>
            )}
          </div>
          <p className="ml-auto hidden text-sm text-text-secondary medium:block">Page {page + 1} of {pages.length}</p>
          <p role="status" aria-live="polite" className={`basis-full text-sm ${ra.status ? "text-text-primary" : "sr-only"}`}>{ra.status || (ra.supported === false ? "Read-aloud is not supported in this browser." : "")}</p>
        </LessonToolbar>
        {ra.supported === false && <p className="mb-4 text-sm text-text-secondary">Your browser does not support read-aloud. The lesson text is unaffected; try a current desktop or mobile browser.</p>}

        {drawer && (
          <div className="fixed inset-0 z-[70] expanded:hidden" role="dialog" aria-modal="true" aria-label="Lesson pages" id="outline-drawer">
            <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/70" onClick={close} />
            <div ref={drawerRef} className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] overflow-y-auto border-r border-border bg-surface-1 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">In this lesson</h2><button type="button" autoFocus onClick={close} className="min-h-11 rounded-full px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Close</button></div>
              {outline}
            </div>
          </div>
        )}

        {ready && (
          <nav aria-label="Lesson pages, progress" className="mb-3 flex flex-col gap-2.5">
            <div className="flex justify-between gap-2 font-mono text-xs text-fx-muted"><span>PAGE {page + 1} OF {pages.length}</span><span>{page < last ? `NEXT: ${pages[page + 1]!.text.toUpperCase()}` : "LAST PAGE"}</span></div>
            <ol aria-hidden="true" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}>
              {pages.map((p, i) => <li key={p.id}><span className={`block h-1.5 rounded-sm ${i < page ? "bg-[#7A9620]" : i === page ? "bg-accent" : "bg-neutral-4"}`} /></li>)}
            </ol>
          </nav>
        )}

        <div ref={bookRef} className="book scroll-mt-32">
          <div ref={sheetRef} className="sheet reader-surface relative p-4 sm:p-8">
            <div aria-hidden="true" className="binding" />
            <div className="date-line">
              <span>Date <span className="date-ink">{today}</span></span>
              <span className="font-mono text-[0.6875rem] tracking-[0.08em]">LESSON {lesson.position.index} OF {lesson.position.total}</span>
            </div>
            <article aria-labelledby="lesson-title">
              <aside id="outcomes" aria-labelledby="outcomes-h" hidden={!show(0)} className="max-w-[70ch] scroll-mt-40 rounded border-l-4 border-accent bg-white/[0.03] p-4">
                <h2 id="outcomes-h" className="text-sm font-semibold">What you will learn</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5">{lesson.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
                {(lesson.prerequisites.length > 0 || lesson.setupGuide) && (
                  <>
                    <h3 className="mt-4 text-sm font-semibold">Before you start</h3>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-text-secondary">
                      {lesson.prerequisites.map((p) => <li key={p}>{p}</li>)}
                      {lesson.setupGuide && <li><Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={`/learn/guides/${lesson.setupGuide.slug}`}>{lesson.setupGuide.title}</Link></li>}
                    </ul>
                  </>
                )}
              </aside>

              {/* Safe to inject: produced at publish time with markdown-it html:false (ADR-0013). */}
              <div id={ARTICLE_ID} className={`lesson-prose ${page === 0 || !ready ? "mt-8" : ""} ${hasMargin ? "has-margin" : ""}`} dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }} />
              <CodeCopy articleId={ARTICLE_ID} />
              <SectionListen articleId={ARTICLE_ID} ra={ra} />

              <div id="finish-page" hidden={!show(last)}>
                <section id="takeaways" aria-labelledby="takeaways-h" className="lesson-prose mt-10 scroll-mt-40 rounded border border-dashed border-border p-4">
                  <h2 id="takeaways-h" className="!mt-0 text-lg font-semibold">Key takeaways</h2>
                  <div dangerouslySetInnerHTML={{ __html: lesson.summaryHtml }} />
                </section>
                {lesson.milestones.length > 0 && (
                  <p className="mt-6 text-sm text-text-secondary">Apply this to your capstone: {lesson.milestones.map((m, i) => <span key={m.key}>{i > 0 && ", "}<Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={m.href}>{m.title} milestone</Link></span>)}. The lesson stands on its own; this is optional practice.</p>
                )}
              </div>
            </article>
          </div>
        </div>

        <div hidden={!show(last)} className="mt-6 space-y-6">
          {assessmentSlot}
          {finishSlot}
        </div>

        {ready && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => go(page - 1)} disabled={page === 0} className={`${navBtn} border border-neutral-4`}><ArrowLeftIcon /> Previous</button>
            <button type="button" onClick={() => go(page + 1)} disabled={page === last} className={`${navBtn} bg-accent font-semibold text-canvas`}>{page < last ? <>Next: {pages[page + 1]!.text} <ArrowRightIcon /></> : "You are on the last page"}</button>
          </div>
        )}
        <p ref={liveRef} aria-live="polite" className="sr-only" />
      </div>
    </div>
  );
}
