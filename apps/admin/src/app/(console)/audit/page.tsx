import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { AuditViewItem, StaffMember } from "@/lib/types";
import { AuditTable } from "./audit-table";

export const metadata: Metadata = { title: "Audit log" };

type Params = { cursor?: string; actor?: string; area?: string; action?: string; targetId?: string; from?: string; to?: string };
const FILTERS = ["actor", "area", "action", "targetId", "from", "to"] as const;

const input = "block min-h-8 rounded-md border border-border bg-surface-0 px-3 text-xs text-text-primary placeholder:text-text-placeholder";
const label = "block text-xs font-medium text-text-secondary";

export default async function AuditPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ limit: "50" });
  for (const key of FILTERS) if (params[key]) query.set(key, params[key]!);
  if (params.cursor) query.set("cursor", params.cursor);
  const [res, staff] = await Promise.all([apiGet<{ items: AuditViewItem[]; next_cursor: string | null }>(`/admin/audit?${query}`), apiGet<{ items: StaffMember[] }>("/admin/staff")]);
  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <Alert>{res.status === 403 ? "You do not have access to the audit log." : res.status === 400 ? "Those filters are not valid." : "The audit log could not be loaded."}</Alert>
      </div>
    );
  }
  const { items, next_cursor: next } = res.data;
  const active = FILTERS.some((k) => params[k]);
  const filterQuery = new URLSearchParams(FILTERS.flatMap((k) => (params[k] ? [[k, params[k]!] as [string, string]] : [])));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="text-sm text-text-secondary">Every admin action, newest first. Entries cannot be edited or deleted. Email addresses are always masked here.</p>
      <form method="get" role="search" aria-label="Filter the audit log" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="actor" className={label}>Actor</label>
          <select id="actor" name="actor" defaultValue={params.actor ?? ""} className={input}>
            <option value="">Anyone</option>
            {staff.ok ? staff.data.items.map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>) : null}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="area" className={label}>Area</label>
          <select id="area" name="area" defaultValue={params.area ?? ""} className={input}>
            <option value="">All areas</option>
            <option value="academy">Academy</option>
            <option value="platform">Platform</option>
          </select>
        </div>
        <div className="space-y-1"><label htmlFor="action" className={label}>Action</label><input id="action" name="action" defaultValue={params.action ?? ""} placeholder="academy.request.approved" className={input} /></div>
        <div className="space-y-1"><label htmlFor="targetId" className={label}>Target or request id</label><input id="targetId" name="targetId" defaultValue={params.targetId ?? ""} className={input} /></div>
        <div className="space-y-1"><label htmlFor="from" className={label}>From (UTC)</label><input id="from" name="from" type="datetime-local" defaultValue={params.from?.slice(0, 16) ?? ""} className={input} /></div>
        <div className="space-y-1"><label htmlFor="to" className={label}>To (UTC)</label><input id="to" name="to" type="datetime-local" defaultValue={params.to?.slice(0, 16) ?? ""} className={input} /></div>
        <button type="submit" className="min-h-8 rounded-md border border-border bg-surface-1 px-3 text-xs hover:bg-surface-2">Apply filters</button>
        <Link href="/audit" className="inline-flex min-h-8 items-center text-xs text-info underline">Clear</Link>
      </form>
      <AuditTable items={items} hasFilters={active} />
      {next ? <Link className="inline-flex min-h-8 items-center text-xs text-info underline" href={`/audit?${new URLSearchParams([...filterQuery.entries(), ["cursor", next]])}`}>Older events</Link> : null}
    </div>
  );
}
