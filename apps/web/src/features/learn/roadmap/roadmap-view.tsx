"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ModuleRow, ModuleStatus } from "@/features/learn/modules";
import { StateBadge, type Status } from "@/features/learn/state-badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

export type RoadmapProps = { title: string; outcome: string | null; modules: ModuleRow[]; capstone: { slug: string; title: string } | null; current: { code: string | null; title: string; started: boolean } | null };

const BADGE: Record<ModuleStatus | "capstone", { state: Status; label?: string }> = { done: { state: "completed" }, current: { state: "now", label: "You are here" }, next: { state: "next" }, locked: { state: "locked" }, capstone: { state: "capstone" } };
const moduleBadge = (s: ModuleStatus | "capstone") => <StateBadge {...BADGE[s]} />;
const border = (s: ModuleStatus | "capstone") => s === "current" ? "border-2 border-accent" : s === "done" ? "border border-accent-deep" : s === "capstone" ? "border border-dashed border-fx-subtle" : "border border-line-strong";
const dot = (s: ModuleStatus) => s === "done" ? "bg-accent" : s === "current" ? "border-2 border-accent" : "border-[1.5px] border-fx-subtle";
const lessonBadge = (state: string, isNext: boolean) => state === "completed" ? <StateBadge state="completed" /> : isNext || state === "in_progress" ? <StateBadge state="now" /> : state === "locked" ? <StateBadge state="locked" /> : null;

const CARD_W = 300, CARD_H = 150, ROW = 265, LEFT_X = 80, RIGHT_X = 740, TOP = 40;

/** Roadmap (Roadmap board): Map / List toggle (List by default below 1024px (expanded)), modules as buttons, detail panel, legend. */
export function RoadmapView({ title, outcome, modules, capstone, current }: RoadmapProps) {
  const [view, setView] = useState<"map" | "list">("map");
  const initial = modules.find((m) => m.status === "current")?.key ?? modules.find((m) => m.status === "next")?.key ?? modules[0]?.key ?? "capstone";
  const [selected, setSelected] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => { try { if (window.matchMedia("(max-width: 1023.98px)").matches) setView("list"); } catch { /* keep map */ } }, 0); // List is the default below the expanded breakpoint
    return () => clearTimeout(t);
  }, []);

  const half = Math.ceil(modules.length / 2);
  const rows = Math.max(half, 1);
  const height = TOP * 2 + (rows - 1) * ROW + CARD_H + (capstone ? 0 : 0);
  const pos = (i: number) => (i < half ? { x: LEFT_X, y: TOP + i * ROW } : { x: RIGHT_X, y: TOP + (i - half) * ROW });
  const cy = height / 2;
  const sel = modules.find((m) => m.key === selected);
  const capSelected = selected === "capstone" && capstone;

  const btnBase = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const ring = (on: boolean) => on ? "shadow-[0_0_0_3px_var(--color-canvas),0_0_0_5px_var(--color-text-primary)]" : "";
  const seg = (on: boolean) => `min-h-11 min-w-11 rounded-md px-4 text-[0.8125rem] ${on ? "bg-text-primary font-semibold text-black" : "bg-transparent font-medium text-text-soft"} ${btnBase}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex max-w-[620px] flex-col gap-2.5">
          <p className="fx-mono-label text-fx-subtle">PILOT PATH</p>
          <h1 className="fx-title">{title}, <span className="font-normal italic text-accent">the whole map.</span></h1>
          <p className="text-[0.9375rem] leading-relaxed text-text-secondary">{modules.length} modules{capstone ? ", then a capstone" : ""}. Select a module to see its lessons. Your progress is shown as you complete lessons.</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <div role="group" aria-label="View" className="inline-flex gap-[3px] rounded-lg border border-line-strong p-[3px]">
            <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")} className={seg(view === "map")}>Map</button>
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={seg(view === "list")}>List</button>
          </div>
          <ul aria-label="Legend" className="flex flex-wrap gap-4 text-[0.8125rem] text-text-secondary">
            <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />Done</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full border-2 border-accent" />You are here</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-full border-[1.5px] border-fx-subtle" />Not started</li>
          </ul>
        </div>
      </div>

      {view === "map" ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-chrome" style={{ backgroundImage: "radial-gradient(var(--color-surface-2) 1px, transparent 1px)", backgroundSize: "24px 24px" }}>
            <div className="relative mx-auto w-[1120px]" style={{ height }}>
              <div aria-hidden="true" className="absolute h-0.5 w-5 bg-line-strong" style={{ left: 380, top: cy }} />
              <div aria-hidden="true" className="absolute h-0.5 w-5 bg-line-strong" style={{ left: 720, top: cy }} />
              <div aria-hidden="true" className="absolute w-0.5 bg-line-strong" style={{ left: 399, top: TOP + CARD_H / 2, height: (rows - 1) * ROW }} />
              <div aria-hidden="true" className="absolute w-0.5 bg-line-strong" style={{ left: 719, top: TOP + CARD_H / 2, height: (rows - 1) * ROW }} />
              <div className="absolute flex h-[100px] w-[240px] flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-text-primary bg-black text-center" style={{ left: 440, top: cy - 50 }}>
                <span className="hand text-3xl font-bold leading-none">{title}</span>
                {outcome && <span title={outcome} className="line-clamp-1 max-w-full px-2 font-mono text-[0.6875rem] text-text-secondary">{outcome}</span>}
              </div>
              {modules.map((m, i) => {
                const p = pos(i);
                return (
                  <button key={m.key} type="button" aria-pressed={selected === m.key} aria-controls="module-detail" onClick={() => setSelected(m.key)}
                    className={`absolute flex flex-col justify-start gap-2 rounded-xl p-4 ${border(m.status)} ${m.status === "current" ? "bg-accent-wash" : "bg-surface-0"} ${ring(selected === m.key)} ${btnBase}`} style={{ left: p.x, top: p.y, width: CARD_W, height: CARD_H }}>
                    <span className="flex justify-between gap-2 font-mono text-[0.6875rem]"><span className="text-fx-subtle">{m.number ? `MODULE ${m.number}` : "MODULE"}</span><span className={m.status === "done" || m.status === "current" ? "text-accent" : "text-fx-subtle"}>{moduleBadge(m.status)}</span></span>
                    <span className="text-left text-[0.9375rem] font-semibold">{m.title}</span>
                    <span className="text-left text-xs text-text-secondary">{m.total} lessons · {m.completed} done</span>
                  </button>
                );
              })}
              {capstone && (
                <button type="button" aria-pressed={selected === "capstone"} aria-controls="module-detail" onClick={() => setSelected("capstone")}
                  className={`absolute flex flex-col gap-2 rounded-xl bg-surface-0 p-4 ${border("capstone")} ${ring(selected === "capstone")} ${btnBase}`} style={{ left: 430, top: Math.min(height - 150, cy + 60), width: 260, height: 130 }}>
                  <span className="flex justify-between font-mono text-[0.6875rem]"><span className="text-fx-subtle">CAPSTONE</span><span className="text-fx-subtle">PROJECT</span></span>
                  <span className="text-left text-[0.9375rem] font-semibold">{capstone.title}</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-[0.8125rem] text-fx-subtle">On narrow screens the map scrolls sideways; the List view is easier on a phone.</p>
        </>
      ) : (
        <ol className="flex flex-col gap-2">
          {modules.map((m) => (
            <li key={m.key}>
              <button type="button" aria-pressed={selected === m.key} aria-controls="module-detail" onClick={() => setSelected(m.key)} className={`flex min-h-11 w-full items-center gap-3.5 rounded-xl px-4 py-3.5 ${border(m.status)} ${m.status === "current" ? "bg-accent-wash" : "bg-surface-0"} ${ring(selected === m.key)} ${btnBase}`}>
                <span aria-hidden="true" className={`size-3 flex-none rounded-full ${dot(m.status)}`} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                  <span className="font-mono text-[0.6875rem] text-fx-subtle">{m.number ? `MODULE ${m.number}` : "MODULE"} · {moduleBadge(m.status)}</span>
                  <span className="text-[0.9375rem] font-semibold">{m.title}</span>
                  <span className="text-xs text-text-secondary">{m.total} lessons · {m.completed} done</span>
                </span>
              </button>
            </li>
          ))}
          {capstone && <li><button type="button" aria-pressed={selected === "capstone"} aria-controls="module-detail" onClick={() => setSelected("capstone")} className={`flex min-h-11 w-full items-center gap-3.5 rounded-xl bg-surface-0 px-4 py-3.5 ${border("capstone")} ${ring(selected === "capstone")} ${btnBase}`}><span aria-hidden="true" className="size-3 flex-none rounded-full border-[1.5px] border-fx-subtle" /><span className="flex flex-col gap-0.5 text-left"><span className="font-mono text-[0.6875rem] text-fx-subtle">CAPSTONE</span><span className="text-[0.9375rem] font-semibold">{capstone.title}</span></span></button></li>}
        </ol>
      )}

      <section id="module-detail" aria-live="polite" aria-labelledby="detail-h" className="flex flex-wrap gap-6 rounded-xl border border-neutral-4 p-6">
        {sel ? (
          <>
            <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2.5">
              <span className="fx-mono-label text-fx-subtle">{sel.number ? `MODULE ${sel.number}` : "MODULE"} · {moduleBadge(sel.status)}</span>
              <h2 id="detail-h" className="text-[1.375rem] font-semibold tracking-tight">{sel.title}</h2>
              <p className="text-sm leading-relaxed text-text-secondary">{sel.lessons[0]?.moduleSummary}</p>
              {sel.status === "current" && current && <div><Button shape="md" href={routes.studyHref()}>{current.started ? "Continue" : "Start"} {current.code ? `lesson ${current.code}` : "lesson"}</Button></div>}
              {sel.status === "locked" && <p className="text-[0.8125rem] text-text-secondary">Opens when you finish the module before it.</p>}
            </div>
            <ol className="min-w-0 flex-[2_1_340px] border-t border-border">
              {sel.lessons.map((l) => (
                <li key={l.id} className="flex items-center gap-3.5 border-b border-border py-3">
                  <span className="w-8 font-mono text-xs text-fx-subtle">{l.code ?? ""}</span>
                  <span className={`flex-1 text-sm ${l.isNext ? "font-semibold" : l.state === "completed" ? "text-text-secondary" : "text-text-soft"}`}>{l.title}</span>
                  <span className={`font-mono text-[0.6875rem] ${l.state === "completed" || l.isNext ? "text-accent" : "text-fx-subtle"}`}>{lessonBadge(l.state, l.isNext)}</span>
                </li>
              ))}
            </ol>
          </>
        ) : capSelected ? (
          <div className="flex flex-col gap-2.5">
            <span className="fx-mono-label text-fx-subtle">CAPSTONE</span>
            <h2 id="detail-h" className="text-[1.375rem] font-semibold tracking-tight">{capstone!.title}</h2>
            <p className="max-w-prose text-sm leading-relaxed text-text-secondary">A client-style project, taken through the eight stages of the software lifecycle. It runs alongside the lessons.</p>
            <div><Link href={routes.capstoneHref(capstone!.slug)} className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-[18px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Open the capstone</Link></div>
          </div>
        ) : <h2 id="detail-h" className="text-base">Select a module.</h2>}
      </section>
    </div>
  );
}
