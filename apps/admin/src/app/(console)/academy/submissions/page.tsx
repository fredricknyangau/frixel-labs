import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me, ProjectRow, Submission } from "@/lib/types";
import { ProjectsTable, SubmissionsTable } from "./submissions-table";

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
          <Link key={v.key} href={`/academy/submissions?view=${v.key}`} aria-current={v.key === view ? "page" : undefined}
            className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${v.key === view ? "border-accent text-text-primary" : "border-border hover:bg-surface-2"}`}>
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
  return <SubmissionsTable items={res.data.items} rubric={res.data.rubric} status={status} canReview={canReview} />;
}

async function Projects({ canDefend }: { canDefend: boolean }) {
  const res = await apiGet<{ items: ProjectRow[] }>("/admin/projects");
  if (!res.ok) return <Alert>{res.status === 403 ? "You do not have access to projects." : "Projects could not be loaded."}</Alert>;
  return <ProjectsTable items={res.data.items} canDefend={canDefend} />;
}
