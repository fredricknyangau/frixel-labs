import type { Metadata } from "next";
import Link from "next/link";
import { Alert, StatusChip } from "@/components/ui";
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
      ) : res.data.items.length === 0 ? (
        <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No learners match.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Learners</caption>
            <thead className="bg-surface-1 text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Learner</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Access and progress</th>
              </tr>
            </thead>
            <tbody>
              {res.data.items.map((l) => (
                <tr key={l.id} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    <Link className="text-info underline" href={`/learners/${l.id}`}>{l.displayName}</Link>
                    <div className="break-all text-text-secondary">{l.email_masked}</div>
                  </td>
                  <td className="px-3 py-2"><StatusChip status={l.status} /></td>
                  <td className="px-3 py-2">
                    {l.enrolments.length === 0 ? <span className="text-text-secondary">no access</span> : (
                      <ul className="space-y-1">
                        {l.enrolments.map((e) => (
                          <li key={e.courseSlug} className="font-mono text-xs">
                            {e.courseSlug}: {e.completedLessons}/{e.totalLessons} lessons{e.revokedAt ? " (revoked)" : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {res.ok && res.data.next_cursor ? (
        <Link className="inline-flex min-h-11 items-center text-info underline" href={`/learners?${new URLSearchParams({ ...(params.q ? { q: params.q } : {}), ...(params.status ? { status: params.status } : {}), cursor: res.data.next_cursor })}`}>Older learners</Link>
      ) : null}
    </div>
  );
}
