"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiSend } from "./study-api";
import type { MapLesson, PathMap } from "./types";

type Node = MapLesson & { courseSlug: string; optional: boolean };
type Branch = { key: string; title: string; optional: boolean; lessons: Node[] };
const W = 920, H = 780, CX = W / 2, CY = H / 2;
const ICON: Record<string, string> = { completed: "✓", in_progress: "◐", not_started: "○", locked: "🔒", optional: "┄" };
const STATE_TEXT: Record<string, string> = { completed: "done", in_progress: "in progress", not_started: "not yet", locked: "locked", optional: "optional" };

function curve(x1: number, y1: number, x2: number, y2: number, bend: number) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${(mx - (dy / len) * bend).toFixed(1)} ${(my + (dx / len) * bend).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/** Radial mind map (#5) with a plain list view that is always one click away (and the default under 480px). */
export function MindMap({ map }: { map: PathMap }) {
  const router = useRouter();
  const [view, setView] = useState<"auto" | "map" | "list">("auto");
  const branches: Branch[] = useMemo(() => {
    const out: Branch[] = [];
    for (const c of map.courses) {
      const byModule = new Map<string, Node[]>();
      for (const l of c.lessons) byModule.set(l.moduleTitle, [...(byModule.get(l.moduleTitle) ?? []), { ...l, courseSlug: c.slug, optional: c.optional }]);
      for (const [title, lessons] of byModule) out.push({ key: `${c.slug}/${title}`, title, optional: c.optional, lessons });
      if (c.lessons.length === 0) out.push({ key: c.slug, title: `${c.title} (no access yet)`, optional: c.optional, lessons: [] });
    }
    return out;
  }, [map]);
  const all = branches.flatMap((b) => b.lessons);
  const [sel, setSel] = useState<string | null>(all.find((l) => l.isNext)?.id ?? all[0]?.id ?? null);
  const selected = all.find((l) => l.id === sel) ?? null;
  const [twig, setTwig] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  async function addTwig(e: React.FormEvent) {
    e.preventDefault(); if (!selected || !twig.trim()) return;
    setBusy(true); const r = await apiSend("POST", "/academy/me/twigs", { lessonId: selected.id, text: twig.trim() }); setBusy(false);
    setMsg(r.ok ? "Twig added." : (r.message ?? "Could not add that.")); if (r.ok) { setTwig(""); router.refresh(); }
  }
  async function removeTwig(id: string) { const r = await apiSend("DELETE", `/academy/me/twigs/${id}`); setMsg(r.ok ? "Twig removed." : "Could not remove it."); if (r.ok) router.refresh(); }

  // positions
  const pos = new Map<string, { x: number; y: number }>();
  const bpos = branches.map((b, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, branches.length) + 0.18; return { b, a, x: CX + Math.cos(a) * 215, y: CY + Math.sin(a) * 180 }; });
  for (const { b, a } of bpos) b.lessons.forEach((l, j) => { const a2 = a + (b.lessons.length === 1 ? 0 : (j - (b.lessons.length - 1) / 2) * 0.42); pos.set(l.id, { x: Math.max(92, Math.min(W - 92, CX + Math.cos(a2) * 375)), y: Math.max(26, Math.min(H - 26, CY + Math.sin(a2) * 318)) }); });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className="hand text-4xl font-bold leading-none">Your learning map</h1>
          <div role="group" aria-label="Map view" className="flex gap-2">
            <button className="btn-pill" aria-pressed={view === "map"} onClick={() => setView("map")}>Map</button>
            <button className="btn-pill" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          </div>
        </div>
        <div className="map-view" data-view={view}>
          <section aria-label="Learning mind map" className="map-graph paper paper-ruled overflow-hidden p-2">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={`${map.path.title}: ${branches.length} topics`}>
              <g fill="none" strokeLinecap="round">
                {bpos.map(({ b, x, y }) => <path key={b.key} d={curve(CX, CY, x, y, 26)} stroke={b.lessons.some((l) => l.state === "in_progress" || l.isNext) ? "#C6F115" : "var(--ink-soft)"} strokeWidth={b.lessons.some((l) => l.isNext) ? 3.4 : 2.2} opacity={b.lessons.some((l) => l.isNext) ? 1 : 0.55} />)}
                {bpos.map(({ b, x, y }) => b.lessons.map((l, j) => { const p = pos.get(l.id)!; return <path key={l.id} d={curve(x, y, p.x, p.y, j % 2 ? 14 : -14)} stroke={l.isNext ? "#C6F115" : "var(--ink-soft)"} strokeWidth={l.isNext ? 3 : 2} strokeDasharray={b.optional ? "2 7" : undefined} opacity={0.7} />; }))}
              </g>
              <g transform={`translate(${CX} ${CY}) rotate(-2)`}><ellipse rx="105" ry="62" fill="var(--card)" stroke="var(--ink)" strokeWidth="3" /><text textAnchor="middle" className="hand" fontSize="21" fontWeight="700" fill="var(--ink)"><tspan x="0" dy="-4">{map.path.title.length > 26 ? map.path.title.slice(0, 26) + "…" : map.path.title}</tspan></text></g>
              {bpos.map(({ b, x, y }, i) => <g key={b.key} transform={`translate(${x} ${y}) rotate(${i % 2 ? 1.5 : -1.5})`}><rect x="-80" y="-20" width="160" height="40" rx="12" fill={b.lessons.some((l) => l.isNext) ? "#C6F115" : "var(--card)"} stroke="var(--ink)" strokeWidth="2" /><text textAnchor="middle" y="7" className="hand" fontSize="19" fontWeight="700" fill={b.lessons.some((l) => l.isNext) ? "#0A0A0A" : "var(--ink)"}>{b.title.length > 18 ? b.title.slice(0, 17) + "…" : b.title}</text></g>)}
              {all.map((l) => { const p = pos.get(l.id)!; const done = l.state === "completed"; const on = l.id === sel;
                return (
                  <g key={l.id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-pressed={on} aria-labelledby={`n-${l.id}`} aria-describedby={`d-${l.id}`} style={{ cursor: "pointer" }}
                    onClick={() => setSel(l.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(l.id); } }}>
                    <desc id={`d-${l.id}`}>{STATE_TEXT[l.state] ?? l.state}{l.isNext ? ", you are here" : ""}</desc>
                    <rect x="-95" y="-32" width="190" height="64" rx="8" fill={on ? "rgba(198,241,21,.35)" : "transparent"} />
                    <text id={`n-${l.id}`} textAnchor="middle" y="5" className="ink" fontSize="15" fill="var(--ink)" textDecoration={done ? "line-through" : undefined} opacity={done ? 0.75 : 1}>{ICON[l.state] ?? "○"} {l.title}</text>
                    {l.isNext && <text aria-hidden="true" x="92" y="-14" className="hand" fontSize="22" fill="var(--note)" transform="rotate(-6)">← you are here</text>}
                  </g>); })}
            </svg>
          </section>
          <section aria-label="Learning map as a list" className="map-list space-y-4">
            {branches.map((b) => (
              <div key={b.key} className="rounded-2xl border border-border p-4">
                <h2 className="font-medium">{b.title}{b.optional ? " (optional)" : ""}</h2>
                <ul className="mt-2 space-y-1">{b.lessons.map((l) => <li key={l.id}><button type="button" onClick={() => setSel(l.id)} aria-pressed={l.id === sel} className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${l.id === sel ? "bg-accent/15" : ""}`}><span aria-hidden>{ICON[l.state]}</span><span className={l.state === "completed" ? "line-through" : ""}>{l.title}</span><span className="ml-auto text-xs text-text-secondary">{STATE_TEXT[l.state]}{l.isNext ? " · you are here" : ""}</span></button></li>)}</ul>
              </div>))}
          </section>
        </div>
        <p className="mt-3 text-sm text-text-secondary"><span className="text-accent">✓</span> done · ◐ in progress · ○ not yet · 🔒 locked · dotted line = optional. A plain list is always one click away.</p>
      </div>
      <aside aria-label="Node details" className="flex h-fit flex-col gap-3 rounded-2xl border border-border p-5 text-sm">
        {selected ? (
          <>
            <p className="text-text-secondary">{selected.moduleTitle} · {STATE_TEXT[selected.state]} · about {selected.estimatedMinutes} min (estimate)</p>
            <h2 className="text-lg font-semibold">{selected.title}</h2>
            <div><p className="font-semibold">Outcome</p><ul className="list-disc pl-5 text-text-secondary">{selected.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></div>
            {selected.competencies.length > 0 && <div><p className="font-semibold">Builds this skill</p><ul className="space-y-1 text-text-secondary">{selected.competencies.map((c) => <li key={c.slug}><span className="text-text-primary">{c.title}.</span> Job task: {c.jobTask}</li>)}</ul></div>}
            {selected.requires.length > 0 && <p><span className="font-semibold">Needs first: </span><span className="text-text-secondary">{selected.requires.map((r) => r.title).join(", ")}</span></p>}
            {selected.whyNext && <p><span className="font-semibold">Why next: </span><span className="text-text-secondary">{selected.whyNext}</span></p>}
            {selected.capstoneMilestones.length > 0 && <p><span className="font-semibold">Capstone milestone: </span><span className="text-text-secondary">{selected.capstoneMilestones.join(", ")}</span></p>}
            <div>
              <p className="font-semibold">Your twigs</p>
              {selected.twigs.length === 0 ? <p className="text-text-secondary">None yet. Add one in your own words after the lesson.</p> :
                <ul className="mt-1 space-y-1">{selected.twigs.map((t) => <li key={t.id} className="hand flex items-center justify-between gap-2 text-xl text-accent"><span>{t.text}</span><button className="btn-pill" onClick={() => removeTwig(t.id)} aria-label={`Remove twig: ${t.text}`}>×</button></li>)}</ul>}
              <form onSubmit={addTwig} className="mt-2 flex gap-2">
                <label htmlFor="twig" className="sr-only">Add a twig in your own words</label>
                <input id="twig" value={twig} onChange={(e) => setTwig(e.target.value)} maxLength={140} placeholder="Add a twig…" className="hand min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-black px-3 text-lg" />
                <button className="btn-pill btn-lime" disabled={busy}>Add</button>
              </form>
              <p role="status" className="mt-1 text-xs text-text-secondary">{msg}</p>
            </div>
            {selected.state === "locked" ? <p className="text-text-secondary">Locked until its prerequisites are done.</p> : <Link className="btn-pill btn-lime" href={`/learn/courses/${(selected as Node).courseSlug}/${selected.slug}`}>{selected.isNext ? "Start a study session" : "Open lesson"} →</Link>}
            {selected.isNext && <Link className="btn-pill" href="/learn/plan">Plan a session first</Link>}
          </>
        ) : <p className="text-text-secondary">Pick a node to see what it is for.</p>}
      </aside>
    </div>
  );
}
