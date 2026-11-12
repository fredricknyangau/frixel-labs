import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Invite, Me } from "@/lib/types";
import { NewInvite } from "./invite-actions";
import { InvitesTable } from "./invites-table";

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
            href={`/academy/invites?status=${tab}`}
            aria-current={tab === status ? "page" : undefined}
            className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium capitalize ${tab === status ? "border-accent text-text-primary" : "border-border hover:bg-surface-2"}`}
          >
            {tab}
          </Link>
        ))}
      </nav>
      <InvitesTable items={res.data.items} canWrite={canWrite} status={status} />
    </div>
  );
}
