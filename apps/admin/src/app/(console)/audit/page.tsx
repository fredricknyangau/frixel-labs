import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { AuditItem, StaffMember } from "@/lib/types";

export const metadata: Metadata = { title: "Audit log" };

type Params = { cursor?: string; actor?: string; action?: string; targetType?: string; targetId?: string; from?: string; to?: string };
const FILTERS = ["actor", "action", "targetType", "targetId", "from", "to"] as const;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ limit: "50" });
  for (const key of FILTERS) if (params[key]) query.set(key, params[key]!);
  if (params.cursor) query.set("cursor", params.cursor);
  const [res, staff] = await Promise.all([apiGet<{ items: AuditItem[]; next_cursor: string | null }>(`/admin/audit?${query}`), apiGet<{ items: StaffMember[] }>("/admin/staff")]);
  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <Alert>{res.status === 403 ? "You do not have access to the audit log." : res.status === 400 ? "Those filters are not valid." : "The audit log could not be loaded."}</Alert>
      </div>
    );
  }
  const { items, next_cursor: next } = res.data;
  const filterQuery = new URLSearchParams(FILTERS.flatMap((k) => (params[k] ? [[k, params[k]!] as [string, string]] : [])));
  const input = "block min-h-11 rounded-md border border-border bg-surface-1 px-3";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="text-text-secondary">Every admin action, newest first. Entries cannot be edited or deleted.</p>
      <form method="get" role="search" aria-label="Filter the audit log" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="actor" className="block text-sm font-medium">Actor</label>
          <select id="actor" name="actor" defaultValue={params.actor ?? ""} className={input}>
            <option value="">Anyone</option>
            {staff.ok ? staff.data.items.map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>) : null}
          </select>
        </div>
        <div className="space-y-1.5"><label htmlFor="action" className="block text-sm font-medium">Action</label><input id="action" name="action" defaultValue={params.action ?? ""} placeholder="academy.request.approved" className={input} /></div>
        <div className="space-y-1.5"><label htmlFor="targetType" className="block text-sm font-medium">Target type</label><input id="targetType" name="targetType" defaultValue={params.targetType ?? ""} placeholder="access_request" className={input} /></div>
        <div className="space-y-1.5"><label htmlFor="targetId" className="block text-sm font-medium">Target id</label><input id="targetId" name="targetId" defaultValue={params.targetId ?? ""} className={input} /></div>
        <div className="space-y-1.5"><label htmlFor="from" className="block text-sm font-medium">From (UTC)</label><input id="from" name="from" type="datetime-local" defaultValue={params.from?.slice(0, 16) ?? ""} className={input} /></div>
        <div className="space-y-1.5"><label htmlFor="to" className="block text-sm font-medium">To (UTC)</label><input id="to" name="to" type="datetime-local" defaultValue={params.to?.slice(0, 16) ?? ""} className={input} /></div>
        <button type="submit" className="min-h-11 rounded-md border border-border bg-surface-1 px-4 hover:bg-surface-2">Apply filters</button>
        <Link href="/audit" className="inline-flex min-h-11 items-center text-info underline">Clear</Link>
      </form>
      {items.length === 0 ? (
        <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No audit events match.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">Audit events</caption>
            <thead className="bg-surface-1 text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">When (UTC)</th>
                <th scope="col" className="px-3 py-2 font-medium">Action</th>
                <th scope="col" className="px-3 py-2 font-medium">Actor</th>
                <th scope="col" className="px-3 py-2 font-medium">Target</th>
                <th scope="col" className="px-3 py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id} className="border-t border-border align-top">
                  <td className="px-3 py-2 font-mono text-xs">{e.createdAt.slice(0, 19).replace("T", " ")}</td>
                  <td className="px-3 py-2 font-mono text-xs">{e.action}</td>
                  <td className="px-3 py-2">{e.actor ? <>{e.actor.displayName}<div className="font-mono text-xs text-text-secondary">{e.actorRole}</div></> : <span className="text-text-secondary">system</span>}</td>
                  <td className="px-3 py-2 font-mono text-xs">{e.targetType}{e.targetId ? ` ${e.targetId.slice(0, 12)}` : ""}</td>
                  <td className="px-3 py-2">{e.reason ?? <span className="text-text-secondary">none</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {next ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/audit?${new URLSearchParams([...filterQuery.entries(), ["cursor", next]])}`}>Older events</Link> : null}
    </div>
  );
}
