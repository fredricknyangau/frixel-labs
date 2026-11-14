import Link from "next/link";
import { CircledNumber, NotebookPanel } from "@/components/notebook";
import { DraftBanner } from "@/features/learn/draft-banner";
import { ProjectForm, SubmissionForm } from "@/features/learn/capstone-forms";
import { unwrap, apiGet } from "@/features/learn/session";
import type { CapstonePayload } from "@/features/learn/types";
import { AiDisclosure, DecisionRecords, type DecisionRecord } from "@/features/study/capstone-v2";
import { ArrowRightIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Capstone", robots: { index: false } };

const STATUS: Record<string, { label: string; tone: string }> = {
  not_started: { label: "Not started", tone: "border-border text-text-secondary" },
  submitted: { label: "Submitted, waiting for review", tone: "border-info/50 text-info" },
  revision_requested: { label: "Revision requested", tone: "border-warning/50 text-warning" },
  accepted: { label: "Accepted", tone: "border-success/50 text-success" },
};
// docs 09 §7: ten rubric dimensions, scored 1-4.
const RUBRIC: [string, string][] = [
  ["Problem understanding", "Clear problem, user, constraints, and scope."], ["Requirements", "Testable requirements and sensible prioritisation."],
  ["Design judgement", "Appropriate architecture and data design, with explained trade-offs."], ["Implementation", "A working, understandable, maintainable solution."],
  ["Verification", "Relevant tests, defect diagnosis, and quality reasoning."], ["Security and privacy", "Proportionate handling of identity, secrets, inputs, and data."],
  ["Release", "Reproducible deployment and safe configuration."], ["Operations", "Ability to inspect behaviour, handle failure, and maintain the product."],
  ["Ownership and explanation", "The learner can explain, debug, and change their own work."], ["Reflection", "Honest limitations, lessons, and prioritised next steps."],
];

async function history(slug: string, stage: number) {
  const r = await apiGet<{ submissions: NonNullable<CapstonePayload["project"]>["milestones"][number]["latestSubmission"][] }>(`/learn/capstone/${encodeURIComponent(slug)}/milestones/${stage}`);
  return r.ok ? r.data.submissions.filter((s): s is NonNullable<typeof s> => !!s) : [];
}

export default async function CapstonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = unwrap(await apiGet<CapstonePayload>(`/learn/capstone/${encodeURIComponent(slug)}`), `/learn/capstone/${slug}`) as CapstonePayload;
  const byStage = new Map(c.project?.milestones.map((m) => [m.stage, m]));
  const histories = new Map<number, Awaited<ReturnType<typeof history>>>();
  if (c.project) for (const m of c.project.milestones) if (m.latestSubmission) histories.set(m.stage, await history(c.definition.slug, m.stage));
  const base = `/learn/capstone/${encodeURIComponent(c.definition.slug)}`;
  const [recs, ai, defs] = c.project ? await Promise.all([
    apiGet<{ items: DecisionRecord[] }>(`${base}/decision-records`), apiGet<{ disclosure: { toolsUsed: string; usedFor: string; verified: string } | null }>(`${base}/ai-disclosure`),
    apiGet<{ items: { id: string; format: string; outcome: string; reviewerQuestions: string[]; changeTaskResult: string; notes: string }[] }>(`${base}/defenses`),
  ]) : [null, null, null];
  const brief = c.definition.clientBrief ?? null;
  const firstOpen = c.project?.milestones.find((m) => m.status === "not_started" || m.status === "revision_requested")?.stage;
  const accepted = c.project?.milestones.filter((m) => m.status === "accepted").length ?? 0;

  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href="/learn" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Dashboard</Link> / Capstone</nav>
      <h1 className="fx-title mt-3">{c.definition.title}</h1>
      <div className="mt-3 space-y-3"><DraftBanner reviewStatus="draft" />
        <p role="note" className="rounded-lg border border-border bg-surface-1 px-4 py-3 text-sm">Capstone pilot: reviewed by hand by the Academy team, with no fixed timeline. Level: {c.definition.level}. Completing it does not guarantee employment, commercial success, or production readiness.</p>
      </div>
      <p className="mt-4 max-w-prose text-text-secondary">{c.definition.brief}</p>

      {brief && (
        <section aria-labelledby="brief-h" className="nb-panel nb-grid mt-6 p-5 sm:p-6">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-text-secondary">Client brief · the client below is fictional</p>
          <h2 id="brief-h" className="mt-1 text-h3 font-medium">{brief.client}</h2>
          <p className="mt-3 max-w-prose text-sm">{brief.problem}</p>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div><h3 className="font-medium">Users</h3><ul className="mt-1 list-disc pl-5 text-text-secondary">{brief.users.map((u) => <li key={u}>{u}</li>)}</ul></div>
            <div><h3 className="font-medium">Constraints</h3><ul className="mt-1 list-disc pl-5 text-text-secondary">{brief.constraints.map((u) => <li key={u}>{u}</li>)}</ul></div>
            <div className="sm:col-span-2"><h3 className="font-medium">Acceptance criteria</h3><ul className="mt-1 list-disc pl-5 text-text-secondary">{brief.acceptance_criteria.map((u) => <li key={u}>{u}</li>)}</ul></div>
          </div>
        </section>
      )}

      {!c.project ? (
        <NotebookPanel as="section" aria-labelledby="start-h" variant="ruled" className="mt-8 p-5 pl-12 sm:p-6 sm:pl-14"><h2 id="start-h" className="text-h3 font-medium">Start your project</h2><p className="mt-1 text-sm text-text-secondary">Describe what you will build. The eight milestones open once you start.</p><ProjectForm slug={c.definition.slug} /></NotebookPanel>
      ) : (
        <NotebookPanel as="section" aria-labelledby="proj-h" variant="ruled" className="mt-8 p-5 pl-12 sm:p-6 sm:pl-14">
          <h2 id="proj-h" className="text-h3 font-medium">{c.project.title}</h2>
          <p className="mt-1 text-text-secondary">{c.project.summary}</p>
          <p className="mt-3 text-sm"><span className="font-mono">{accepted}/{c.stages.length}</span> milestones accepted</p>
        </NotebookPanel>
      )}

      <section aria-labelledby="stages-h" className="mt-10">
        <h2 id="stages-h" className="text-h3 font-medium">Milestones: the software delivery stages</h2>
        <p className="mt-1 text-sm text-text-secondary">The process is iterative: you may return to an earlier stage when evidence or feedback changes the problem or the design. Keep it proportionate to the project.</p>
        <ol className="relative mt-5 space-y-6 before:absolute before:bottom-4 before:left-4 before:top-4 before:border-l before:border-dashed before:border-neutral-4">
          {c.stages.map((s) => {
            const m = byStage.get(s.stage);
            const status = STATUS[m?.status ?? "not_started"]!;
            const open = m && (m.status === "not_started" || m.status === "revision_requested");
            const past = histories.get(s.stage) ?? [];
            return (
              <li key={s.stage} id={`stage-${s.stage}`} className="relative scroll-mt-24 pl-12">
                <CircledNumber n={s.stage} className="absolute left-0 top-3 bg-black" />
                <div className="nb-panel nb-grid p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-medium">{s.title}</h3>
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${status.tone}`}>{status.label}</span>
                  </div>
                  <p className="mt-2 text-sm"><span className="font-medium">Required evidence:</span> <span className="text-text-secondary">{s.evidence}</span></p>
                  {brief?.milestones.find((x) => x.stage === s.key) && <p className="mt-1 text-sm"><span className="font-medium">For this brief:</span> <span className="text-text-secondary">{brief.milestones.find((x) => x.stage === s.key)!.deliverable}</span></p>}
                  {!m && <p className="mt-2 text-sm text-text-secondary">Start your project to open this milestone.</p>}
                  {past.length > 0 && (
                    <details className="mt-3" open={past.length === 1}>
                      <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Submission and review history ({past.length})</summary>
                      <ol className="space-y-3 text-sm">
                        {past.map((sub) => (
                          <li key={sub.id} className="rounded border border-border/70 p-3">
                            <p className="font-medium">Version {sub.version} · <time dateTime={sub.submittedAt}>{new Date(sub.submittedAt).toLocaleDateString()}</time></p>
                            <ul className="list-disc pl-5">{sub.links.map((l) => <li key={l} className="break-all">{l}</li>)}</ul>
                            {sub.notes && <p className="mt-1 text-text-secondary">{sub.notes}</p>}
                            {sub.review ? (
                              <div className="mt-2 rounded border border-dashed border-border p-3">
                                <p className="font-medium">Review: {sub.review.decision === "accepted" ? "Accepted" : "Revision requested"}</p>
                                <p className="mt-1">{sub.review.feedback}</p>
                                <p className="mt-1 text-text-secondary">Scores (1 insufficient evidence, 2 developing, 3 competent, 4 strong): {Object.entries(sub.review.scores).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(", ")}</p>
                              </div>
                            ) : <p className="mt-2 text-text-secondary">Waiting for review.</p>}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                  {open && (
                    <details className="mt-3 rounded-lg border border-border/70 px-3" open={s.stage === firstOpen}>
                      <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">{m.status === "revision_requested" ? "Resubmit evidence" : "Submit evidence for this milestone"}</summary>
                      <div className="pb-3"><SubmissionForm slug={c.definition.slug} stage={s.stage} /></div>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {c.project && recs?.ok && ai?.ok && (
        <>
          <DecisionRecords slug={c.definition.slug} items={recs.data.items} template={brief?.decision_record_template ?? "Title, context, options, decision, consequences."} />
          <AiDisclosure slug={c.definition.slug} initial={ai.data.disclosure} template={brief?.ai_disclosure_template ?? "Tools used, what for, what I verified."} />
          <section aria-labelledby="def-h" className="mt-10">
            <h2 id="def-h" className="text-h3 font-medium">Defence</h2>
            <p className="mt-1 max-w-prose text-sm text-text-secondary">After your milestones, a reviewer asks you to explain your work and make a small change or fix a bug (live or recorded). Results appear here.</p>
            {defs?.ok && defs.data.items.length > 0 ? (
              <ul className="mt-3 space-y-3">{defs.data.items.map((d) => <li key={d.id} className="rounded-xl border border-border p-4 text-sm"><p className="font-medium">{d.format === "live" ? "Live" : "Recorded"} defence: {d.outcome === "passed" ? "passed" : "revisit some points"}</p><p className="mt-1 text-text-secondary">Change task: {d.changeTaskResult}</p>{d.reviewerQuestions.length > 0 && <ul className="mt-1 list-disc pl-5 text-text-secondary">{d.reviewerQuestions.map((q) => <li key={q}>{q}</li>)}</ul>}{d.notes && <p className="mt-1">{d.notes}</p>}</li>)}</ul>
            ) : <p className="mt-3 text-sm text-text-secondary">No defence recorded yet.</p>}
          </section>
          <p className="mt-10"><Link href="/learn/portfolio" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-medium hover:border-accent">Build your proof portfolio (optional, private until you consent)<ArrowRightIcon className="ml-1.5" /></Link></p>
        </>
      )}

      <section aria-labelledby="rubric-h" className="mt-12">
        <h2 id="rubric-h" className="text-h3 font-medium">How your work is reviewed</h2>
        <p className="mt-1 max-w-prose text-sm text-text-secondary">Reviewers score each dimension from 1 (insufficient evidence) to 4 (strong and well justified). A critical safety or security defect, or being unable to explain your own work, means revision even if the application runs. You always get actionable feedback and a way to resubmit.</p>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {RUBRIC.map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-sm text-text-secondary">{v}</dd></div>)}
        </dl>
      </section>
    </main>
  );
}
