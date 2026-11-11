import type { Metadata } from "next";
import Link from "next/link";
import { Alert, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { AccessRequest, Me } from "@/lib/types";
import { RequestReview } from "./request-review";

export const metadata: Metadata = { title: "Access requests" };

const TABS = ["pending", "approved", "rejected", "all"] as const;

export default async function AccessRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string; cursor?: string }> }) {
  const params = await searchParams;
  const status = (TABS as readonly string[]).includes(params.status ?? "") ? params.status! : "pending";
  const [res, me, courses] = await Promise.all([
    apiGet<{ items: AccessRequest[]; next_cursor: string | null }>(`/admin/access-requests?status=${status}&limit=25${params.cursor ? `&cursor=${encodeURIComponent(params.cursor)}` : ""}`),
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
  const canDecide = me.ok && me.data.permissions.includes("academy.requests:decide");
  const courseSlugs = courses.ok ? courses.data.items.map((c) => c.slug) : [];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Access requests</h1>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={`/access-requests?status=${tab}`}
            aria-current={tab === status ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-md border px-3 capitalize ${tab === status ? "border-accent text-accent" : "border-border hover:bg-surface-2"}`}
          >
            {tab}
          </Link>
        ))}
      </nav>
      {res.data.items.length === 0 ? (
        <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No {status === "all" ? "" : status} requests.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[760px] text-left text-sm">
            <caption className="sr-only">Access requests</caption>
            <thead className="bg-surface-1 text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Received (UTC)</th>
                <th scope="col" className="px-3 py-2 font-medium">Applicant</th>
                <th scope="col" className="px-3 py-2 font-medium">Course</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {res.data.items.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="px-3 py-2 font-mono text-xs">{r.createdAt.slice(0, 16).replace("T", " ")}</td>
                  <td className="px-3 py-2"><div>{r.name}</div><div className="break-all text-text-secondary">{r.email_masked}</div></td>
                  <td className="px-3 py-2 font-mono text-xs">{r.courseSlug ?? "none"}</td>
                  <td className="px-3 py-2">
                    <StatusChip status={r.status} />
                    {r.decision ? <div className="mt-1 max-w-xs text-xs text-text-secondary">{r.decision.reason}</div> : null}
                  </td>
                  <td className="px-3 py-2 text-right">{r.status === "pending" && canDecide ? <RequestReview request={r} courses={courseSlugs} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {res.data.next_cursor ? (
        <Link className="inline-flex min-h-11 items-center text-info underline" href={`/access-requests?status=${status}&cursor=${encodeURIComponent(res.data.next_cursor)}`}>Older requests</Link>
      ) : null}
    </div>
  );
}
