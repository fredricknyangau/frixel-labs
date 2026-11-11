import type { Metadata } from "next";
import Link from "next/link";
import { Alert, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Invite, Me } from "@/lib/types";
import { InviteRowActions, NewInvite } from "./invite-actions";

export const metadata: Metadata = { title: "Invites" };

const TABS = ["all", "open", "used", "expired", "revoked"] as const;

export default async function InvitesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const params = await searchParams;
  const status = (TABS as readonly string[]).includes(params.status ?? "") ? params.status! : "all";
  const [res, me, courses] = await Promise.all([
    apiGet<{ items: Invite[] }>(`/admin/invites?status=${status}`),
    apiGet<Me>("/admin/me"),
    apiGet<{ items: { slug: string }[] }>("/admin/courses"),
  ]);
  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Invites</h1>
        <Alert>{res.status === 403 ? "You do not have access to invites." : "Invites could not be loaded."}</Alert>
      </div>
    );
  }
  const canWrite = me.ok && me.data.permissions.includes("academy.invites:write");
  const courseSlugs = courses.ok ? courses.data.items.map((c) => c.slug) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Invites</h1>
        {canWrite ? <NewInvite courses={courseSlugs} /> : null}
      </div>
      <p className="text-text-secondary">Invite links are shown once when created and cannot be recovered. If a link is lost, reissue the invite.</p>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={`/invites?status=${tab}`}
            aria-current={tab === status ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-md border px-3 capitalize ${tab === status ? "border-accent text-accent" : "border-border hover:bg-surface-2"}`}
          >
            {tab}
          </Link>
        ))}
      </nav>
      {res.data.items.length === 0 ? (
        <p className="rounded border border-border bg-surface-1 p-6 text-text-secondary">No invites{status === "all" ? "" : ` with status ${status}`}.</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[760px] text-left text-sm">
            <caption className="sr-only">Invites</caption>
            <thead className="bg-surface-1 text-text-secondary">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Email</th>
                <th scope="col" className="px-3 py-2 font-medium">Course</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Expires (UTC)</th>
                <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {res.data.items.map((i) => (
                <tr key={i.id} className="border-t border-border align-top">
                  <td className="break-all px-3 py-2">{i.email_masked}{i.role !== "learner" ? <span className="ml-2 font-mono text-xs text-text-secondary">{i.role}</span> : null}</td>
                  <td className="px-3 py-2 font-mono text-xs">{i.courseSlug ?? "none"}</td>
                  <td className="px-3 py-2"><StatusChip status={i.status} /></td>
                  <td className="px-3 py-2 font-mono text-xs">{i.expiresAt.slice(0, 16).replace("T", " ")}</td>
                  <td className="px-3 py-2 text-right">{canWrite ? <InviteRowActions invite={i} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
