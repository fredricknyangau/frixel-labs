import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { AccessRequest, Me } from "@/lib/types";
import { RequestsTable } from "./requests-table";

export const metadata: Metadata = { title: "Access requests" };

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "decided", label: "Decided" },
  { key: "all", label: "All" },
] as const;

type Page = { items: AccessRequest[]; next_cursor: string | null };
type Params = { status?: string; cursor?: string; search?: string; review?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AccessRequestsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const status = TABS.some((t) => t.key === params.status) ? params.status! : "pending";
  const search = (params.search ?? "").trim().slice(0, 100);
  const review = params.review && UUID.test(params.review) ? params.review : null;

  const query = new URLSearchParams({ status, limit: "25" });
  if (search) query.set("search", search);
  if (params.cursor) query.set("cursor", params.cursor);

  const [res, me, courses] = await Promise.all([
    apiGet<Page>(`/admin/access-requests?${query}`),
    apiGet<Me>("/admin/me"),
    apiGet<{ items: { slug: string }[] }>("/admin/courses"),
  ]);

  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Access requests</h1>
        <Alert>{res.status === 403 ? "You do not have access to access requests." : "Access requests could not be loaded."}</Alert>
      </div>
    );
  }

  // Search hrefs open the drawer with ?review=<id>. The API has no by-id read, so when the request is not on this
  // page we look in the latest 50 of every status before giving up.
  let reviewItem = review ? (res.data.items.find((r) => r.id === review) ?? null) : null;
  if (review && !reviewItem) {
    const wide = await apiGet<Page>("/admin/access-requests?status=all&limit=50");
    reviewItem = wide.ok ? (wide.data.items.find((r) => r.id === review) ?? null) : null;
  }

  const perms = me.ok ? me.data.permissions : [];
  const base = new URLSearchParams();
  if (search) base.set("search", search);
  const tabHref = (key: string) => `/academy/requests?${new URLSearchParams([["status", key], ...base.entries()])}`;
  const olderHref = res.data.next_cursor ? `/academy/requests?${new URLSearchParams([["status", status], ...base.entries(), ["cursor", res.data.next_cursor]])}` : null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Access requests</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Request status" className="flex gap-1">
          {TABS.map((tab) => (
            <Link
              key={tab.key}
              href={tabHref(tab.key)}
              aria-current={tab.key === status ? "page" : undefined}
              className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${tab.key === status ? "border-accent text-text-primary" : "border-border text-text-secondary hover:bg-surface-1"}`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <form method="get" role="search" aria-label="Search requests" className="flex items-center gap-2">
          <input type="hidden" name="status" value={status} />
          <label htmlFor="req-search" className="sr-only">Search by name or email</label>
          <input id="req-search" name="search" defaultValue={search} maxLength={100} placeholder="Search name or email" className="min-h-8 w-56 rounded-md border border-border bg-surface-0 px-3 text-xs text-text-primary placeholder:text-text-placeholder" />
          <button type="submit" className="min-h-8 rounded-md border border-border bg-surface-1 px-3 text-xs hover:bg-surface-2">Search</button>
        </form>
      </div>
      {perms.includes("academy.requests:export") ? (
        // A plain GET form: the browser downloads the CSV (the server sends Content-Disposition). No client code needed.
        <form method="get" action="/api/v1/admin/access-requests/export" aria-label="Export requests as CSV" className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="status" value={status} />
          {search ? <input type="hidden" name="search" value={search} /> : null}
          <button type="submit" className="min-h-8 rounded-md border border-border bg-surface-1 px-3 text-xs hover:bg-surface-2">Export CSV</button>
          <label className="inline-flex min-h-8 items-center gap-2 text-xs text-text-secondary">
            <input type="checkbox" name="include_emails" value="true" className="h-4 w-4 accent-accent" />
            Include full emails
          </label>
          <span className="text-xs text-text-meta">Same filters as this list, up to 5,000 rows. Emails are masked unless ticked. Logged.</span>
        </form>
      ) : null}
      {review && !reviewItem ? <Alert tone="info">That request is not in the latest 50. Search for it by name.</Alert> : null}
      <RequestsTable
        key={`${status}|${search}|${params.cursor ?? ""}`}
        items={res.data.items}
        courses={courses.ok ? courses.data.items.map((c) => c.slug) : []}
        canDecide={perms.includes("academy.requests:decide")}
        canReveal={perms.includes("academy.pii:reveal")}
        review={reviewItem}
        hasFilters={Boolean(search) || status !== "pending"}
      />
      {olderHref ? <Link className="inline-flex min-h-8 items-center text-xs text-info underline" href={olderHref}>Older requests</Link> : null}
    </div>
  );
}
