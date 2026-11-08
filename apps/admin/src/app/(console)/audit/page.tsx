import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";

export const metadata: Metadata = { title: "Audit log" };

interface AuditItem {
  id: string;
  createdAt: string;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  requestId: string | null;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const { cursor } = await searchParams;
  const res = await apiGet<{ items: AuditItem[]; next_cursor: string | null }>(`/admin/audit?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <Alert>{res.status === 403 ? "You do not have access to the audit log." : "The audit log could not be loaded."}</Alert>
      </div>
    );
  }
  const { items, next_cursor: next } = res.data;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="text-text-secondary">Every admin action, newest first. Entries cannot be edited or deleted.</p>
      {items.length === 0 ? (
        <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No audit events yet.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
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
                  <td className="px-3 py-2 font-mono text-xs">{e.actorUserId ? `${e.actorUserId.slice(0, 8)} · ${e.actorRole ?? "?"}` : "system"}</td>
                  <td className="px-3 py-2 font-mono text-xs">{e.targetType}{e.targetId ? ` ${e.targetId.slice(0, 12)}` : ""}</td>
                  <td className="px-3 py-2">{e.reason ?? <span className="text-text-secondary">none</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {next ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/audit?cursor=${encodeURIComponent(next)}`}>Older events</Link> : null}
    </div>
  );
}
