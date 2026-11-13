import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { PersonRow } from "@/lib/types";
import { PeopleTable } from "./people-table";

export const metadata: Metadata = { title: "People" };

const ROLES = ["learner", "instructor", "admin"];
const STATUSES = ["active", "disabled"];

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; cursor?: string }> }) {
  const params = await searchParams;
  const search = (params.q ?? "").trim().slice(0, 100);
  const role = ROLES.includes(params.role ?? "") ? params.role! : "";
  const status = STATUSES.includes(params.status ?? "") ? params.status! : "";
  const query = new URLSearchParams({ limit: "25" });
  if (search) query.set("search", search);
  if (role) query.set("role", role);
  if (status) query.set("status", status);
  if (params.cursor) query.set("cursor", params.cursor);
  const res = await apiGet<{ items: PersonRow[]; next_cursor: string | null }>(`/admin/people?${query}`);

  const olderQuery = new URLSearchParams();
  if (search) olderQuery.set("q", search);
  if (role) olderQuery.set("role", role);
  if (status) olderQuery.set("status", status);

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">People</h1>
        <p className="m-0 text-sm text-text-secondary">Everyone with an account, across products. Open a person to export their data or, for a learner, erase their personal data.</p>
      </div>
      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="q" className="block text-xs font-medium text-text-secondary">Search name or email</label>
          <input id="q" name="q" defaultValue={search} maxLength={100} className="block min-h-[34px] rounded-md border border-border bg-[#0A0A0A] px-3 text-sm" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="role" className="block text-xs font-medium text-text-secondary">Role</label>
          <select id="role" name="role" defaultValue={role} className="block min-h-[34px] rounded-md border border-border bg-surface-1 px-3 text-sm">
            <option value="">Any</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="status" className="block text-xs font-medium text-text-secondary">Status</label>
          <select id="status" name="status" defaultValue={status} className="block min-h-[34px] rounded-md border border-border bg-surface-1 px-3 text-sm">
            <option value="">Any</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <button type="submit" className="min-h-[34px] rounded-md border border-border bg-surface-1 px-4 text-sm hover:bg-surface-2">Search</button>
      </form>
      {res.ok ? (
        <>
          <PeopleTable items={res.data.items} hasFilters={Boolean(search || role || status)} />
          {res.data.next_cursor ? (
            <Link className="inline-flex min-h-11 items-center text-info underline" href={`/people?${new URLSearchParams([...olderQuery.entries(), ["cursor", res.data.next_cursor]])}`}>Older accounts</Link>
          ) : null}
        </>
      ) : (
        failureView(res, "people")
      )}
    </div>
  );
}
