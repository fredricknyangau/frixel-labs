"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CircledNumber, NotebookPanel, StepArrow } from "@/components/notebook";
import { StateBadge } from "../state-badge";
import type { MilestoneRef, NodeState } from "../types";

export type RoadmapNode = {
  id: string; title: string; state: NodeState; estimate: number; outcomes: string[]; requires: string[];
  optional?: boolean; href?: string; why?: string; hasQuiz?: boolean; milestones?: MilestoneRef[]; note?: string;
};
export type RoadmapGroup = { id: string; title: string; summary?: string; nodes: RoadmapNode[] };
export type RoadmapCapstone = {
  title: string; href?: string; started: boolean;
  milestones: { stage: number; key: string; title: string; status: string | null; lessons: { id: string; title: string }[] }[];
};

const MILESTONE_STATUS: Record<string, string> = { not_started: "Not started", submitted: "Submitted, waiting for review", revision_requested: "Revision requested", accepted: "Accepted" };
const ring: Record<NodeState, string> = {
  not_started: "border-border", in_progress: "border-info", completed: "border-success bg-success/10", locked: "border-warning/60 border-dashed", optional: "border-border border-dashed",
};

/**
 * The path map (docs 01 §3, §10). Mostly linear and readable on a phone: one column of nodes, a
 * connector line, and a parallel capstone track (a second column on wide screens, below on narrow ones).
 * Every node is a real <button> (aria-expanded) that opens an inline detail panel, so the map is
 * keyboard-complete; the "Outline" view is the plain list equivalent. States are icon + text + colour.
 */
export function PathRoadmap({ label, courses = [], groups, capstone, preview = false }: { label: string; courses?: RoadmapNode[]; groups: RoadmapGroup[]; capstone?: RoadmapCapstone | null; preview?: boolean }) {
  const uid = useId();
  const [view, setView] = useState<"map" | "outline">("map");
  const [open, setOpen] = useState<string | null>(null);
  const [stage, setStage] = useState<number | null>(null);

  const all = [...courses, ...groups.flatMap((g) => g.nodes)];
  const openNode = all.find((n) => n.id === open) ?? null;
  const lessonsOfStage = new Set(capstone?.milestones.find((m) => m.stage === stage)?.lessons.map((l) => l.id) ?? []);
  const stagesOfOpen = new Set(openNode?.milestones?.map((m) => m.stage) ?? []);
  const select = (id: string) => { setOpen((cur) => (cur === id ? null : id)); };

  const nodeRow = (n: RoadmapNode) => {
    const isOpen = open === n.id;
    const related = lessonsOfStage.has(n.id);
    const panelId = `${uid}-${n.id}`;
    return (
      <li key={n.id} className="relative pl-9">
        <span aria-hidden className={`absolute left-0 top-2 grid size-7 place-items-center rounded-full border-2 bg-black ${ring[n.state]} ${related ? "ring-2 ring-accent" : ""}`}>
          <svg viewBox="0 0 16 16" className="size-3.5 text-text-primary">
            {n.state === "completed" && <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            {n.state === "in_progress" && <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />}
            {n.state === "locked" && <path d="M5 7.5h6v5H5zM6 7.5V6a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
            {n.state === "optional" && <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
          </svg>
        </span>
        <button
          type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => select(n.id)}
          className={`flex min-h-12 w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isOpen ? "border-accent bg-white/[0.04]" : related ? "border-accent/60" : "border-border bg-surface-1"}`}
        >
          <span className="min-w-0 font-medium text-balance">{n.title}{n.optional && <span className="ml-2 text-xs font-normal text-text-secondary">(optional)</span>}</span>
          <span className="flex items-center gap-2"><span className="font-mono text-xs text-text-secondary">~{n.estimate} min</span><StateBadge state={n.state} /></span>
        </button>
        {isOpen && (
          <NotebookPanel id={panelId} variant="ruled" className="mt-2 p-4 pl-14 text-sm">
            {n.outcomes.length > 0 && (<><p className="font-medium">Outcome{n.outcomes.length > 1 ? "s" : ""}</p><ul className="mt-1 list-disc space-y-1 pl-5 text-text-secondary">{n.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></>)}
            <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
              <dt className="font-medium">Estimate</dt><dd className="text-text-secondary">About {n.estimate} minutes. This is an estimate{n.hasQuiz ? ", and includes a short quiz" : ""}.</dd>
              <dt className="font-medium">Prerequisites</dt><dd className="text-text-secondary">{n.requires.length ? `Complete first: ${n.requires.join(", ")}` : "None inside this course."}</dd>
              {n.why && (<><dt className="font-medium">Why next</dt><dd className="text-text-secondary">{n.why}</dd></>)}
              {n.note && (<><dt className="font-medium">Note</dt><dd className="text-text-secondary">{n.note}</dd></>)}
            </dl>
            {n.milestones && n.milestones.length > 0 && (
              <p className="mt-3 text-text-secondary">Supports capstone: {n.milestones.map((m, i) => <span key={m.key}>{i > 0 && ", "}{capstone?.href ? <Link className="text-text-primary underline underline-offset-4" href={`${capstone.href}#stage-${m.stage}`}>{m.title}</Link> : m.title}</span>)}</p>
            )}
            <div className="mt-3">
              {n.state === "locked" ? <p className="text-warning">Locked: {n.requires.length ? `finish ${n.requires.join(", ")} first.` : "a prerequisite is not met yet."}</p>
                : n.href ? <Link href={n.href} className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-canvas hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-black">{n.state === "completed" ? "Review lesson" : n.state === "in_progress" ? "Continue" : "Open"}</Link>
                : preview ? <p className="text-text-secondary">Lessons open after you are invited and signed in.</p> : null}
            </div>
          </NotebookPanel>
        )}
      </li>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Select a node to see its outcome, prerequisites and estimate.</p>
        <div role="group" aria-label="Roadmap view" className="inline-flex rounded-full border border-border p-0.5">
          {(["map", "outline"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${view === v ? "bg-accent font-medium text-canvas" : "text-text-secondary hover:text-text-primary"}`}>
              {v === "map" ? "Map" : "Outline"}
            </button>
          ))}
        </div>
      </div>

      {view === "outline" ? (
        <nav aria-label={`${label}, outline`} className="mt-4">
          {courses.length > 0 && (<><h3 className="font-medium">Courses in this path</h3><ol className="mt-2 list-decimal space-y-1 pl-6 text-sm">{courses.map((c) => <li key={c.id}>{c.href ? <Link className="underline underline-offset-4" href={c.href}>{c.title}</Link> : c.title}{c.optional ? " (optional)" : ""}: {stateText(c.state)}</li>)}</ol></>)}
          {groups.map((g) => (
            <div key={g.id} className="mt-4">
              <h3 className="font-medium">{g.title}</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-6 text-sm">
                {g.nodes.map((n) => <li key={n.id}>{n.href && n.state !== "locked" ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={n.href}>{n.title}</Link> : n.title}: {stateText(n.state)}, about {n.estimate} min (estimate){n.requires.length && n.state === "locked" ? `. Complete first: ${n.requires.join(", ")}` : ""}</li>)}
              </ol>
            </div>
          ))}
          {capstone && (<div className="mt-4"><h3 className="font-medium">Capstone milestones</h3><ol className="mt-2 list-decimal space-y-1.5 pl-6 text-sm">{capstone.milestones.map((m) => <li key={m.key}>{capstone.href ? <Link className="underline underline-offset-4" href={`${capstone.href}#stage-${m.stage}`}>{m.title}</Link> : m.title}: {MILESTONE_STATUS[m.status ?? "not_started"]}{m.lessons.length ? `. Supported by: ${m.lessons.map((l) => l.title).join(", ")}` : ""}</li>)}</ol></div>)}
        </nav>
      ) : (
        <div className={`mt-4 grid gap-8 ${capstone ? "expanded:grid-cols-[minmax(0,1fr)_19rem]" : ""}`}>
          <div>
            {courses.length > 0 && (
              <section aria-label="Courses in this path" className="mb-6">
                <h3 className="font-mono text-xs uppercase tracking-[0.08em] text-text-secondary">Courses in this path</h3>
                <ol className="relative mt-3 space-y-3 before:absolute before:left-3.5 before:top-4 before:h-[calc(100%-2rem)] before:border-l before:border-dashed before:border-neutral-4">{courses.map(nodeRow)}</ol>
              </section>
            )}
            {groups.map((g) => (
              <section key={g.id} aria-label={g.title} className="mb-8">
                <h3 className="text-lg font-medium">{g.title}</h3>
                {g.summary && <p className="text-sm text-text-secondary">{g.summary}</p>}
                <ol className="relative mt-3 space-y-3 before:absolute before:left-3.5 before:top-4 before:h-[calc(100%-2rem)] before:border-l before:border-neutral-4">{g.nodes.map(nodeRow)}</ol>
              </section>
            ))}
          </div>

          {capstone && (
            <section aria-label="Capstone track" className="expanded:border-l expanded:border-dashed expanded:border-neutral-4 expanded:pl-6">
              <h3 className="font-mono text-xs uppercase tracking-[0.08em] text-text-secondary">Capstone track (runs in parallel)</h3>
              <p className="mt-1 text-sm text-text-secondary">{capstone.title}. {capstone.started ? "" : "Start your project to open the milestones."}</p>
              <ol className="mt-3 space-y-2">
                {capstone.milestones.map((m, i) => {
                  const active = stage === m.stage || stagesOfOpen.has(m.stage);
                  return (
                    <li key={m.key}>
                      <button type="button" aria-pressed={stage === m.stage} onClick={() => setStage((cur) => (cur === m.stage ? null : m.stage))}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active ? "border-accent bg-accent/[0.06]" : "border-border bg-surface-1"}`}>
                        <CircledNumber n={m.stage} />
                        <span className="min-w-0"><span className="block font-medium">{m.title}</span><span className="block text-xs text-text-secondary">{MILESTONE_STATUS[m.status ?? "not_started"]}</span></span>
                      </button>
                      {stage === m.stage && (
                        <div className="ml-4 mt-1 border-l-2 border-accent pl-3 text-sm">
                          {m.lessons.length ? (<><p className="text-text-secondary">Supported by:</p><ul className="mt-1 space-y-1">{m.lessons.map((l) => <li key={l.id}><button type="button" onClick={() => { setOpen(l.id); document.getElementById(`${uid}-${l.id}`)?.scrollIntoView({ block: "center" }); }} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">{l.title}</button></li>)}</ul></>) : <p className="text-text-secondary">No lesson in this course is linked to this milestone yet.</p>}
                          {capstone.href && <Link href={`${capstone.href}#stage-${m.stage}`} className="inline-flex min-h-11 items-center underline underline-offset-4">Open this milestone</Link>}
                        </div>
                      )}
                      {i < capstone.milestones.length - 1 && <span aria-hidden className="ml-3 block h-3 border-l border-dashed border-neutral-4" />}
                    </li>
                  );
                })}
              </ol>
              <StepArrow direction="down" className="mx-auto mt-2 hidden expanded:block" />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function stateText(s: NodeState) {
  return { not_started: "Not started", in_progress: "In progress", completed: "Completed", locked: "Locked", optional: "Optional" }[s];
}
