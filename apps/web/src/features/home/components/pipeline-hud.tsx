"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Glass } from "@/components/ui/glass";
import { hud } from "../content";
import { TRACE_ROWS, TraceList, type TraceRow } from "./trace-list";

/**
 * Illustrative delivery workflow. Everything in it is example data and says so.
 *
 * One continuous route is computed from the real card positions (getBoundingClientRect,
 * re-measured by ResizeObserver) and drawn as SVG paths in pixel coordinates, so it can
 * not drift when card text wraps. The route runs through the card centres; the cards are
 * opaque, so it shows only in the gaps and lands exactly on each card's edge.
 *
 * A single pulse travels 01 -> 05, then takes the branch to "Document & teach". When it
 * reaches a card, that card lights up and the matching delivery-event row is added to the
 * trace, so line, cards and log are one sequence.
 *
 * It runs only while the tab is visible and the HUD is on screen, never under
 * prefers-reduced-motion (static route, every row shown), and stops on unmount.
 */

type NodeKey = keyof typeof hud.nodes;
const ORDER: NodeKey[] = ["problem", "architecture", "build", "verify", "ship", "teach"];
const LAST = ORDER.length - 1;
const BRANCH_LEG = LAST - 1; // leg 4: ship -> teach

/** Grid cell per node from sm up (snake: 01 02 03 across, then 04 under 03, 05, branch). */
const CELL: Record<NodeKey, string> = {
  problem: "sm:col-start-1 sm:row-start-1",
  architecture: "sm:col-start-2 sm:row-start-1",
  build: "sm:col-start-3 sm:row-start-1",
  verify: "sm:col-start-3 sm:row-start-2",
  ship: "sm:col-start-2 sm:row-start-2",
  teach: "sm:col-start-1 sm:row-start-2",
};

const TRAVEL_MS = 700;
const PAUSE_MS = 400;
const END_PAUSE_MS = 1600;
const IDLE_MS = 700;
const TAIL_LEN = 8;
const TRAIL_STEP = 7; // px between trail dots

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type Poly = { pts: Pt[]; cum: number[]; len: number };
type Leg = { poly: "main" | "branch"; from: number; to: number };
type Geometry = {
  w: number;
  h: number;
  main: Poly;
  branch: Poly;
  legs: Leg[]; // 5 legs; leg i joins node i and i + 1
  entry: { poly: "main" | "branch"; s: number }[]; // where the route meets card i's edge
};

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const centre = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Where the ray from a rect's centre towards `toward` crosses the rect's edge. */
function edgePoint(r: Rect, toward: Pt): Pt {
  const c = centre(r);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const t = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

function poly(pts: Pt[]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return { pts, cum, len: cum[cum.length - 1] };
}

function pointAt(p: Poly, s: number): Pt {
  const t = Math.max(0, Math.min(p.len, s));
  for (let i = 1; i < p.pts.length; i++) {
    if (t <= p.cum[i] || i === p.pts.length - 1) {
      const seg = p.cum[i] - p.cum[i - 1] || 1;
      const k = (t - p.cum[i - 1]) / seg;
      return { x: p.pts[i - 1].x + (p.pts[i].x - p.pts[i - 1].x) * k, y: p.pts[i - 1].y + (p.pts[i].y - p.pts[i - 1].y) * k };
    }
  }
  return p.pts[0];
}

const d = (p: Poly) => p.pts.map((q, i) => `${i ? "L" : "M"} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ");

function buildGeometry(w: number, h: number, rects: Rect[]): Geometry {
  const c = rects.map(centre);
  const main = poly(c.slice(0, LAST)); // nodes 0..4
  const branch = poly([c[LAST - 1], c[LAST]]); // ship -> teach, starting where the main route ends
  const legs: Leg[] = [];
  const entry: Geometry["entry"] = [{ poly: "main", s: 0 }];
  for (let i = 0; i < LAST; i++) {
    const exitD = dist(c[i], edgePoint(rects[i], c[i + 1]));
    const entryD = dist(edgePoint(rects[i + 1], c[i]), c[i + 1]);
    if (i < BRANCH_LEG) {
      legs.push({ poly: "main", from: main.cum[i] + exitD, to: main.cum[i + 1] - entryD });
      entry.push({ poly: "main", s: main.cum[i + 1] - entryD });
    } else {
      legs.push({ poly: "branch", from: exitD, to: branch.len - entryD });
      entry.push({ poly: "branch", s: branch.len - entryD });
    }
  }
  return { w, h, main, branch, legs, entry };
}

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const ease = (t: number) => t * t * (3 - 2 * t);

function stamp(date: Date) {
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}.${p(date.getMilliseconds(), 3)}`;
}

// Static first paint (identical on server and client): the whole sequence, newest first.
const INITIAL_TIMES = ["10:42:07.112", "10:42:05.880", "10:42:04.031", "10:42:02.540", "10:42:01.208", "10:41:59.730"];
const INITIAL_ROWS: TraceRow[] = [...hud.templates]
  .reverse()
  .map((t, i) => ({ id: -(i + 1), time: INITIAL_TIMES[i], ...t }));

function NodeCard({ k, active, setRef }: { k: NodeKey; active: boolean; setRef: (el: HTMLLIElement | null) => void }) {
  const n = hud.nodes[k];
  const branch = k === "teach";
  return (
    <li ref={setRef} data-active={active || undefined} className={`relative z-10 ${CELL[k]}`}>
      {/* Opaque base so the route (drawn behind) shows only in the gaps between cards. */}
      <div
        className={`h-full rounded-lg border bg-canvas transition-[border-color,box-shadow] duration-300 ${
          active
            ? "border-accent/70 shadow-[0_0_0_1px_rgb(198_241_21/0.25),0_0_24px_rgb(198_241_21/0.18)]"
            : branch
              ? "border-dashed border-white/15"
              : "border-white/15"
        }`}
      >
        <div className={`h-full rounded-[inherit] px-3 py-2 transition-colors duration-300 ${active ? "bg-accent/[0.07]" : "bg-white/[0.03]"}`}>
          <p className="font-mono text-xs leading-none text-text-secondary">{n.n}</p>
          <p className="mt-1.5 text-sm leading-tight font-medium text-text-primary">{n.title}</p>
          <p className="mt-1 font-mono text-xs leading-snug text-text-secondary">{n.sub}</p>
        </div>
      </div>
    </li>
  );
}

export function PipelineHud() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const mainLit = useRef<SVGPathElement>(null);
  const branchLit = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const trail = useRef<(SVGCircleElement | null)[]>([]);

  const [geom, setGeom] = useState<Geometry | null>(null);
  const geomRef = useRef<Geometry | null>(null);
  const [activeRaw, setActive] = useState(-1);
  const [rowsRaw, setRows] = useState<TraceRow[]>(INITIAL_ROWS);
  const reduced = useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
  // Reduced motion: nothing is highlighted, the route is static, and every row is shown.
  const active = reduced ? -1 : activeRaw;
  const rows = reduced ? INITIAL_ROWS : rowsRaw;
  const rowId = useRef(0);

  // --- Measure the real card positions, relative to the stage ---------------------------
  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const sr = stage.getBoundingClientRect();
    const rects: Rect[] = [];
    for (const el of cardRefs.current) {
      if (!el) return;
      const r = el.getBoundingClientRect();
      rects.push({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height });
    }
    const g = buildGeometry(sr.width, sr.height, rects);
    geomRef.current = g;
    setGeom(g);
  }, []);

  useLayoutEffect(() => {
    measure();
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    cardRefs.current.forEach((el) => el && ro.observe(el));
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const paths = useMemo(() => (geom ? { main: d(geom.main), branch: d(geom.branch) } : null), [geom]);

  // --- Draw the lit part of the route and the pulse, without React renders --------------
  const paint = useCallback((mainS: number, branchS: number, pulse: { poly: "main" | "branch"; s: number; from: number; opacity: number } | null) => {
    const g = geomRef.current;
    if (!g) return;
    mainLit.current?.setAttribute("stroke-dasharray", `${Math.max(0, mainS)} ${g.main.len + 1}`);
    branchLit.current?.setAttribute("stroke-dasharray", `${Math.max(0, branchS)} ${g.branch.len + 1}`);
    const dotEl = dot.current;
    if (!dotEl) return;
    if (!pulse || pulse.opacity <= 0) {
      dotEl.setAttribute("opacity", "0");
      trail.current.forEach((t) => t?.setAttribute("opacity", "0"));
      return;
    }
    const p = pulse.poly === "main" ? g.main : g.branch;
    const pt = pointAt(p, pulse.s);
    dotEl.setAttribute("cx", pt.x.toFixed(1));
    dotEl.setAttribute("cy", pt.y.toFixed(1));
    dotEl.setAttribute("opacity", String(pulse.opacity));
    trail.current.forEach((t, k) => {
      if (!t) return;
      const s = pulse.s - (k + 1) * TRAIL_STEP;
      if (s < pulse.from) return t.setAttribute("opacity", "0"); // never trail across a card
      const q = pointAt(p, s);
      t.setAttribute("cx", q.x.toFixed(1));
      t.setAttribute("cy", q.y.toFixed(1));
      t.setAttribute("opacity", String(pulse.opacity * (1 - (k + 1) / (TAIL_LEN + 1)) * 0.7));
    });
  }, []);

  // Keep the paint in step with geometry (also gives the static route under reduced motion).
  useEffect(() => {
    if (!geom) return;
    if (reduced) paint(geom.main.len, geom.branch.len, null);
  }, [geom, reduced, paint]);

  // --- The sequencer ------------------------------------------------------------------
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced) return;

    type Phase = "idle" | "pause" | "travel";
    let phase: Phase = "idle";
    let node = 0;
    let t = 0;
    let raf = 0;
    let last = 0;
    let onScreen = false;

    const arrive = (n: number) => {
      setActive(n);
      const tpl = hud.templates[n];
      const id = rowId.current++;
      setRows((prev) => [{ id, time: stamp(new Date()), fresh: true, ...tpl }, ...prev].slice(0, TRACE_ROWS));
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(now - last, 100); // a stall never makes the pulse jump
      last = now;
      const g = geomRef.current;
      if (!g) return;
      t += dt;

      if (phase === "idle") {
        paint(0, 0, null);
        if (t >= IDLE_MS) {
          phase = "pause";
          node = 0;
          t = 0;
          arrive(0);
        }
        return;
      }

      if (phase === "pause") {
        const hold = node === LAST ? END_PAUSE_MS : PAUSE_MS;
        const e = g.entry[node];
        const mainS = node === LAST ? g.main.len : node === 0 ? 0 : e.s;
        const branchS = node === LAST ? g.branch.len : 0;
        // The pulse sits on the card's edge, then fades as the card's glow takes over.
        const opacity = node === 0 || t > 150 ? 0 : 1 - t / 150;
        paint(mainS, branchS, opacity > 0 ? { poly: e.poly, s: e.s, from: 0, opacity } : null);
        if (t >= hold) {
          t = 0;
          if (node === LAST) {
            phase = "idle";
            setActive(-1);
          } else phase = "travel";
        }
        return;
      }

      // travel: node -> node + 1 along its leg
      const leg = g.legs[node];
      const k = ease(Math.min(1, t / TRAVEL_MS));
      const s = leg.from + (leg.to - leg.from) * k;
      const mainS = leg.poly === "main" ? s : g.main.len;
      const branchS = leg.poly === "branch" ? s : 0;
      const fadeIn = Math.min(1, t / 90);
      paint(mainS, branchS, { poly: leg.poly, s, from: leg.from, opacity: fadeIn });
      if (t >= TRAVEL_MS) {
        node += 1;
        t = 0;
        phase = "pause";
        arrive(node);
      }
    };

    const run = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const sync = () => (onScreen && !document.hidden ? run() : stop());

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(root);
    document.addEventListener("visibilitychange", sync);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduced, paint]);

  return (
    <Glass
      role="group"
      aria-label="Illustrative example: a Frixel delivery workflow from problem to ship, with a branch to document and teach"
      className="overflow-hidden bg-black/55 shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9)]"
    >
      <div ref={rootRef}>
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 font-mono text-xs">
          <span className="min-w-0 truncate text-text-primary">{hud.title}</span>
          <span className="flex shrink-0 items-center gap-4 text-text-secondary">
            <span className="hidden md:inline lg:hidden xl:inline">{hud.summary}</span>
            <span className="rounded-full border border-border px-2 py-0.5">{hud.status}</span>
          </span>
        </div>

        {/* Stage: one DOM for every width. 1 column below sm, a 3 x 2 snake from sm. */}
        <div className="grid-dots px-4 py-5 sm:px-5 sm:py-6">
          <div ref={stageRef} className="relative">
            {geom && paths && (
              <svg aria-hidden width={geom.w} height={geom.h} className="pointer-events-none absolute inset-0 z-0 overflow-visible">
                {/* The route: unlit base, then the part the pulse has already travelled. */}
                <path d={paths.main} fill="none" stroke="rgb(255 255 255 / 0.2)" strokeWidth={1.5} />
                <path d={paths.branch} fill="none" stroke="rgb(255 255 255 / 0.2)" strokeWidth={1.5} strokeDasharray="3 4" />
                <path ref={mainLit} d={paths.main} fill="none" stroke="rgb(198 241 21 / 0.75)" strokeWidth={1.5} strokeDasharray={reduced ? undefined : "0 9999"} />
                <path ref={branchLit} d={paths.branch} fill="none" stroke="rgb(198 241 21 / 0.75)" strokeWidth={1.5} strokeDasharray={reduced ? undefined : "0 9999"} />
                {!reduced && (
                  <g>
                    {Array.from({ length: TAIL_LEN }, (_, k) => (
                      <circle
                        key={k}
                        ref={(el) => {
                          trail.current[k] = el;
                        }}
                        r={Math.max(1.2, 3.4 - k * 0.28)}
                        fill="#C6F115"
                        opacity={0}
                      />
                    ))}
                    <circle ref={dot} r={3.5} fill="#C6F115" opacity={0} style={{ filter: "drop-shadow(0 0 6px #C6F115)" }} />
                  </g>
                )}
              </svg>
            )}
            <ol className="relative grid grid-cols-1 gap-y-8 sm:grid-cols-3 sm:gap-x-7 sm:gap-y-14">
              {ORDER.map((k, i) => (
                <NodeCard
                  key={k}
                  k={k}
                  active={active === i}
                  setRef={(el) => {
                    cardRefs.current[i] = el;
                  }}
                />
              ))}
            </ol>
          </div>
        </div>

        {/* Trace */}
        <div className="border-t border-white/[0.06] px-4 py-4">
          <div className="mb-3 flex justify-between font-mono text-xs tracking-wider text-text-secondary uppercase">
            <span>{hud.traceLabel}</span>
            <span>{hud.status}</span>
          </div>
          <TraceList rows={rows} />
        </div>
      </div>
    </Glass>
  );
}
