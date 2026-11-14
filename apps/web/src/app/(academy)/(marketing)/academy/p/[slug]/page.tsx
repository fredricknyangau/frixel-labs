import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import { NotebookPage } from "@/components/notebook";

export const dynamic = "force-dynamic";
export const metadata = { title: "Portfolio", robots: { index: false, follow: false } };

type Item =
  | { kind: "capstone_project"; title: string; summary: string; brief: string; stages: { stage: number; title: string; status: string }[] }
  | { kind: "decision_record"; title: string; context: string; options: string; decision: string; consequences: string; version: number }
  | { kind: "milestone_review"; stage: number; stageTitle: string; decision: string; scores: Record<string, number>; label: string };
type Portfolio = { slug: string; headline: string; items: Item[] };

/** Public proof portfolio (G9). Only items the learner chose; 404 for missing, private and revoked alike. */
export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await apiGet<Portfolio>(`/academy/portfolios/${encodeURIComponent(slug)}`);
  if (!res.ok) notFound();
  const p = res.data;
  return (
    <main id="main-content" tabIndex={-1} className="study flex-1 focus:outline-none" data-paper="cream" data-plain="false">
      <div className="gutter mx-auto max-w-4xl py-10">
        <NotebookPage as="article">
          <p className="font-mono text-xs uppercase" style={{ color: "var(--ink-soft)" }}>FRIXEL ACADEMY · LEARNER PORTFOLIO (PILOT)</p>
          <h1 className="hand mb-6 mt-1 text-5xl font-bold leading-none">{p.headline || "Portfolio"}</h1>
          {p.items.length === 0 && <p className="ink-body">Nothing to show yet.</p>}
          <div className="space-y-8">
            {p.items.map((it, i) => (
              <section key={i} aria-label={it.kind.replace("_", " ")}>
                {it.kind === "capstone_project" && <><h2 className="hand text-3xl font-bold">{it.title}</h2><p className="ink-body">{it.summary}</p><p className="text-sm" style={{ color: "var(--ink-soft)" }}>Capstone brief: {it.brief} (fictional client)</p>
                  <ul className="mt-2 text-sm">{it.stages.map((s) => <li key={s.stage}>{s.stage}. {s.title}: {s.status.replace("_", " ")}</li>)}</ul></>}
                {it.kind === "decision_record" && <><h2 className="hand text-3xl font-bold">Decision: {it.title}</h2>
                  {(["context", "options", "decision", "consequences"] as const).map((k) => <p key={k} className="ink-body"><strong className="capitalize">{k}. </strong>{it[k]}</p>)}</>}
                {it.kind === "milestone_review" && <><h2 className="hand text-3xl font-bold">Stage {it.stage}: {it.stageTitle}</h2><p className="ink-body">Result: {it.decision === "accepted" ? "accepted" : "revision requested"}. <em>{it.label}</em></p>
                  <ul className="text-sm">{Object.entries(it.scores).map(([k, v]) => <li key={k}>{k.replace(/_/g, " ")}: {v} of 4</li>)}</ul></>}
              </section>
            ))}
          </div>
        </NotebookPage>
      </div>
    </main>
  );
}
