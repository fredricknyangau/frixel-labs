import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { CapstoneDefinitionRow } from "@/lib/types";

export const metadata: Metadata = { title: "Capstones" };

export default async function CapstonesPage() {
  const res = await apiGet<{ items: CapstoneDefinitionRow[] }>("/admin/academy/capstones");
  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Capstones</h1>
        <p className="m-0 text-sm text-text-secondary">Each capstone is a project learners build over eight stages. See where people are and open the projects. Reviews stay on <Link className="underline" href="/academy/submissions">Submissions</Link>.</p>
      </div>
      {!res.ok ? (
        failureView(res, "capstones")
      ) : res.data.items.length === 0 ? (
        <Card><p className="m-0 text-sm text-text-secondary">No capstone is defined yet. Capstones come from the learning path content.</p></Card>
      ) : (
        res.data.items.map((c) => (
          <Card key={c.slug} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="m-0 text-base font-medium">{c.title}</h2>
                <p className="m-0 font-mono text-xs text-text-secondary">{c.slug} · {c.level} · path {c.path_slug}</p>
              </div>
              <Link className="inline-flex min-h-8 items-center text-sm text-info underline" href={`/academy/capstones/${c.slug}`}>{c.projects} {c.projects === 1 ? "project" : "projects"}: open list</Link>
            </div>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${c.title}: learners per stage`}>
              <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                <caption className="sr-only">Learners per stage for {c.title}</caption>
                <thead>
                  <tr className="border-b border-border-card text-[11px] uppercase tracking-[0.06em] text-text-meta">
                    <th scope="col" className="py-1.5 pr-3 font-mono font-medium">Stage</th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-mono font-medium">Working</th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-mono font-medium">Submitted</th>
                    <th scope="col" className="py-1.5 text-right font-mono font-medium">Accepted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171717]">
                  {c.by_stage.length === 0 ? (
                    <tr><td colSpan={4} className="py-2 text-text-secondary">No learner has started this capstone.</td></tr>
                  ) : (
                    c.by_stage.map((s) => (
                      <tr key={s.stage}>
                        <th scope="row" className="py-1.5 pr-3 font-normal">{s.stage}. <span className="capitalize">{s.stage_key}</span></th>
                        <td className="py-1.5 pr-3 text-right font-mono">{s.in_progress}</td>
                        <td className="py-1.5 pr-3 text-right font-mono">{s.submitted}</td>
                        <td className="py-1.5 text-right font-mono">{s.accepted}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
