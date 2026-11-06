import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { ProjectForm, SubmissionForm } from "@/features/learn/capstone-forms";
import { unwrap, apiGet } from "@/features/learn/session";
import type { CapstonePayload } from "@/features/learn/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Capstone", robots: { index: false } };

const STATUS: Record<string, string> = { not_started: "Not started", submitted: "Submitted, waiting for review", revision_requested: "Revision requested", accepted: "Accepted" };

export default async function CapstonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = unwrap(await apiGet<CapstonePayload>(`/learn/capstone/${encodeURIComponent(slug)}`), `/learn/capstone/${slug}`) as CapstonePayload;
  const byStage = new Map(c.project?.milestones.map((m) => [m.stage, m]));
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-4xl flex-1 py-8 focus:outline-none md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href="/learn" className="underline-offset-4 hover:underline">Dashboard</Link> / Capstone</nav>
      <h1 className="mt-3 text-h2 font-medium text-balance">{c.definition.title}</h1>
      <div className="mt-3 space-y-3"><DraftBanner reviewStatus="draft" />
        <p role="note" className="rounded-lg border border-border bg-surface-1 px-4 py-3 text-sm">Capstone pilot: reviewed by hand by the Academy team, with no fixed timeline. Level: {c.definition.level}. Completing it is not a guarantee of employment or of production readiness.</p>
      </div>
      <p className="mt-4 max-w-prose text-text-secondary">{c.definition.brief}</p>

      {!c.project ? (
        <section aria-labelledby="start-h" className="mt-8"><h2 id="start-h" className="text-h3 font-medium">Start your project</h2><ProjectForm slug={c.definition.slug} /></section>
      ) : (
        <section aria-labelledby="proj-h" className="mt-8">
          <h2 id="proj-h" className="text-h3 font-medium">{c.project.title}</h2>
          <p className="mt-1 text-text-secondary">{c.project.summary}</p>
        </section>
      )}

      <section aria-labelledby="stages-h" className="mt-10">
        <h2 id="stages-h" className="text-h3 font-medium">Milestones (software delivery stages)</h2>
        <ol className="mt-4 space-y-4">
          {c.stages.map((s) => {
            const m = byStage.get(s.stage);
            const sub = m?.latestSubmission;
            const open = m && (m.status === "not_started" || m.status === "revision_requested");
            return (
              <li key={s.stage} className="rounded-lg border border-border bg-surface-1 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">{s.stage}. {s.title}</h3>
                  <span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium">{STATUS[m?.status ?? "not_started"]}</span>
                </div>
                <p className="mt-2 text-sm text-text-secondary">Evidence expected: {s.evidence}</p>
                {sub && (
                  <div className="mt-3 text-sm">
                    <p className="font-medium">Latest submission (version {sub.version})</p>
                    <ul className="list-disc pl-5">{sub.links.map((l) => <li key={l} className="break-all">{l}</li>)}</ul>
                    {sub.review && (
                      <div className="mt-2 rounded border border-dashed border-border p-3">
                        <p className="font-medium">Review: {sub.review.decision === "accepted" ? "Accepted" : "Revision requested"}</p>
                        <p className="mt-1">{sub.review.feedback}</p>
                        <p className="mt-1 text-text-secondary">Scores (1 = insufficient evidence, 4 = strong): {Object.entries(sub.review.scores).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(", ")}</p>
                      </div>
                    )}
                  </div>
                )}
                {open && <SubmissionForm slug={c.definition.slug} stage={s.stage} />}
              </li>
            );
          })}
        </ol>
        {!c.project && <p className="mt-3 text-sm text-text-secondary">Start your project to open the milestones.</p>}
      </section>
    </main>
  );
}
