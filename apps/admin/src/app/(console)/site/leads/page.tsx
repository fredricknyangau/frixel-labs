import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { LeadDetail, LeadsPage, Me } from "@/lib/types";
import { LeadsTable } from "./leads-table";

export const metadata: Metadata = { title: "Leads" };

const TABS = [
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
] as const;

type Params = { status?: string; search?: string; cursor?: string; id?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WebsiteLeadsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const q = await searchParams;
  const status = TABS.some((t) => t.key === q.status) ? q.status! : "new";
  const search = (q.search ?? "").trim().slice(0, 100);
  const id = q.id && UUID.test(q.id) ? q.id : null;

  const query = new URLSearchParams({ status, limit: "25" });
  if (search) query.set("search", search);
  if (q.cursor) query.set("cursor", q.cursor);
  const [res, me, detail] = await Promise.all([
    apiGet<LeadsPage>(`/admin/site/leads?${query}`),
    apiGet<Me>("/admin/me"),
    id ? apiGet<{ lead: LeadDetail }>(`/admin/site/leads/${id}`) : Promise.resolve(null),
  ]);
  const canWrite = me.ok && me.data.permissions.includes("site.leads:write");
  const tabHref = (key: string) => `/site/leads?${new URLSearchParams([["status", key], ...(search ? [["search", search]] : [])])}`;

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Leads</h1>
        <p className="m-0 text-sm text-text-secondary">Enquiries sent through the contact form on the company website. Emails are masked; revealing one is logged. Leads are deleted 12 months after their last update.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Lead status" className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <Link key={t.key} href={tabHref(t.key)} aria-current={t.key === status ? "page" : undefined}
              className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${t.key === status ? "border-accent text-text-primary" : "border-border text-text-secondary hover:text-text-primary"}`}>
              {t.label}
              {res.ok && t.key !== "all" ? <span className="ml-1.5 font-mono text-text-meta">{res.data.counts[t.key]}</span> : null}
            </Link>
          ))}
        </nav>
        <form method="get" role="search" aria-label="Search leads" className="flex items-center gap-2">
          <input type="hidden" name="status" value={status} />
          <label htmlFor="lead-search" className="sr-only">Search by name, organisation or email</label>
          <input id="lead-search" name="search" defaultValue={search} maxLength={100} placeholder="Search name or organisation" className="min-h-8 w-56 rounded-md border border-border bg-surface-0 px-3 text-xs text-text-primary placeholder:text-text-placeholder" />
          <button type="submit" className="min-h-8 rounded-md border border-border bg-surface-1 px-3 text-xs hover:bg-surface-2">Search</button>
        </form>
      </div>
      {res.ok ? (
        <>
          <LeadsTable key={`${status}|${search}|${q.cursor ?? ""}|${detail && detail.ok ? `${detail.data.lead.id}|${detail.data.lead.updatedAt}` : ""}`} items={res.data.items} detail={detail && detail.ok ? detail.data.lead : null} canWrite={canWrite} filtered={status !== "new" || Boolean(search)} />
          {res.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/site/leads?${new URLSearchParams([["status", status], ...(search ? [["search", search]] : []), ["cursor", res.data.next_cursor]])}`}>Older leads</Link> : null}
        </>
      ) : (
        failureView(res, "leads")
      )}
    </div>
  );
}
