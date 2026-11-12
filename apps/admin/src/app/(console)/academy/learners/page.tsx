import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { LearnersTable } from "./learners-table";
import { apiGet } from "@/lib/api";
import type { LearnerRow } from "@/lib/types";

export const metadata: Metadata = { title: "Learners" };

export default async function LearnersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; cursor?: string }> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ limit: "25" });
  if (params.q) query.set("search", params.q);
  if (params.status === "active" || params.status === "disabled") query.set("status", params.status);
  if (params.cursor) query.set("cursor", params.cursor);
  const res = await apiGet<{ items: LearnerRow[]; next_cursor: string | null }>(`/admin/learners?${query}`);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Learners</h1>
      <p className="text-text-secondary">Identity, enrolment and progress only. Learners&apos; journals, notes and study sessions are private and never shown here.</p>
      <form method="get" className="flex flex-wrap items-end gap-3" role="search">
        <div className="space-y-1.5">
          <label htmlFor="q" className="block text-sm font-medium">Search name or email</label>
          <input id="q" name="q" defaultValue={params.q ?? ""} className="block min-h-11 rounded-md border border-border bg-surface-1 px-3" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="status" className="block text-sm font-medium">Status</label>
          <select id="status" name="status" defaultValue={params.status ?? ""} className="block min-h-11 rounded-md border border-border bg-surface-1 px-3">
            <option value="">Any</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
        <button type="submit" className="min-h-11 rounded-md border border-border bg-surface-1 px-4 hover:bg-surface-2">Search</button>
      </form>
      {!res.ok ? (
        <Alert>{res.status === 403 ? "You do not have access to learners." : "Learners could not be loaded."}</Alert>
      ) : (
        <LearnersTable items={res.data.items} hasFilters={Boolean(params.q || params.status)} />
      )}
      {res.ok && res.data.next_cursor ? (
        <Link className="inline-flex min-h-11 items-center text-info underline" href={`/academy/learners?${new URLSearchParams({ ...(params.q ? { q: params.q } : {}), ...(params.status ? { status: params.status } : {}), cursor: res.data.next_cursor })}`}>Older learners</Link>
      ) : null}
    </div>
  );
}
