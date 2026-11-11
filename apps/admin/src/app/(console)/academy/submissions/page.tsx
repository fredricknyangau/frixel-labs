import type { Metadata } from "next";
import Link from "next/link";
import { Alert, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me, ProjectRow, Submission } from "@/lib/types";
import { DefenseDialog } from "./defense-dialog";
import { ReviewDialog } from "./review-dialog";

export const metadata: Metadata = { title: "Submissions" };

const VIEWS = [
  { key: "pending", label: "Awaiting review" },
  { key: "reviewed", label: "Reviewed" },
  { key: "projects", label: "Projects and defences" },
] as const;

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const params = await searchParams;
  const view = VIEWS.some((v) => v.key === params.view) ? params.view! : "pending";
  const me = await apiGet<Me>("/admin/me");
  const perms = me.ok ? me.data.permissions : [];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Submissions</h1>
      <nav aria-label="Views" className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link key={v.key} href={`/submissions?view=${v.key}`} aria-current={v.key === view ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-md border px-3 ${v.key === view ? "border-accent text-accent" : "border-border hover:bg-surface-2"}`}>
            {v.label}
          </Link>
        ))}
      </nav>
      {view === "projects" ? <Projects canDefend={perms.includes("academy.submissions:defense")} /> : <Submissions status={view as "pending" | "reviewed"} canReview={perms.includes("academy.submissions:review")} />}
    </div>
  );
}

async function Submissions({ status, canReview }: { status: "pending" | "reviewed"; canReview: boolean }) {
  const res = await apiGet<{ items: Submission[]; rubric: string[] }>(`/admin/submissions?status=${status}`);
  if (!res.ok) return <Alert>{res.status === 403 ? "You do not have access to submissions." : "Submissions could not be loaded."}</Alert>;
  if (res.data.items.length === 0) return <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">{status === "pending" ? "Nothing is waiting for review." : "No reviewed submissions yet."}</p>;
  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">Submissions</caption>
        <thead className="bg-surface-1 text-text-secondary">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Submitted (UTC)</th>
            <th scope="col" className="px-3 py-2 font-medium">Learner</th>
            <th scope="col" className="px-3 py-2 font-medium">Stage</th>
            <th scope="col" className="px-3 py-2 font-medium">{status === "pending" ? "Message" : "Review"}</th>
            <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {res.data.items.map((s) => (
            <tr key={s.id} className="border-t border-border align-top">
              <td className="px-3 py-2 font-mono text-xs">{s.submittedAt.slice(0, 16).replace("T", " ")}</td>
              <td className="px-3 py-2"><Link className="text-info underline" href={`/learners/${s.learner.id}`}>{s.learner.displayName}</Link></td>
              <td className="px-3 py-2 font-mono text-xs">{s.stage} {s.stageKey} v{s.version}</td>
              <td className="max-w-md px-3 py-2">
                {s.review ? <><StatusChip status={s.review.decision === "accepted" ? "approved" : "pending"} /> <span className="ml-1">{s.review.decision.replace("_", " ")}</span><div className="mt-1 text-text-secondary">{s.review.feedback}</div></> : <span className="line-clamp-3">{s.message}</span>}
              </td>
              <td className="px-3 py-2 text-right">{status === "pending" && canReview ? <ReviewDialog submission={s} rubric={res.data.rubric} /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Projects({ canDefend }: { canDefend: boolean }) {
  const res = await apiGet<{ items: ProjectRow[] }>("/admin/projects");
  if (!res.ok) return <Alert>{res.status === 403 ? "You do not have access to projects." : "Projects could not be loaded."}</Alert>;
  if (res.data.items.length === 0) return <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No capstone projects yet.</p>;
  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">Capstone projects</caption>
        <thead className="bg-surface-1 text-text-secondary">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Learner</th>
            <th scope="col" className="px-3 py-2 font-medium">Project</th>
            <th scope="col" className="px-3 py-2 font-medium">Stages accepted</th>
            <th scope="col" className="px-3 py-2 font-medium">Defences</th>
            <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {res.data.items.map((p) => (
            <tr key={p.id} className="border-t border-border align-top">
              <td className="px-3 py-2">{p.learner.displayName}</td>
              <td className="px-3 py-2">{p.title}<div className="text-text-secondary">{p.definitionTitle}</div></td>
              <td className="px-3 py-2 font-mono text-xs">{p.stages.filter((s) => s.status === "accepted").length}/{p.stages.length}</td>
              <td className="px-3 py-2 font-mono text-xs">{p.defenses.length === 0 ? "none" : p.defenses.map((d) => `${d.format}: ${d.outcome}`).join(", ")}</td>
              <td className="px-3 py-2 text-right">{canDefend ? <DefenseDialog project={p} /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
