import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { CapstoneProjectRow } from "@/lib/types";
import { CapstoneProjectsTable } from "./projects-table";

export const metadata: Metadata = { title: "Capstone projects" };

export default async function CapstoneProjectsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ cursor?: string }> }) {
  const { slug } = await params;
  const { cursor } = await searchParams;
  const query = new URLSearchParams({ limit: "25" });
  if (cursor) query.set("cursor", cursor);
  const res = await apiGet<{ items: CapstoneProjectRow[]; next_cursor: string | null }>(`/admin/academy/capstones/${encodeURIComponent(slug)}/projects?${query}`);
  if (!res.ok) return failureView(res, "this capstone's projects");
  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <nav aria-label="Breadcrumbs" className="text-xs text-text-meta"><Link className="text-text-secondary underline hover:text-text-primary" href="/academy/capstones">Capstones</Link> › <span className="font-mono text-text-primary">{slug}</span></nav>
      <h1 className="m-0 text-2xl font-semibold tracking-tight">Capstone projects</h1>
      <p className="m-0 text-sm text-text-secondary">Newest first. Open <Link className="underline" href="/academy/submissions?view=projects">Submissions: projects and defences</Link> to review work or record a defence.</p>
      <CapstoneProjectsTable items={res.data.items} />
      {res.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/academy/capstones/${slug}?cursor=${res.data.next_cursor}`}>Older projects</Link> : null}
    </div>
  );
}
