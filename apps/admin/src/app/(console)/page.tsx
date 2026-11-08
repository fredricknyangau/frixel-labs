import type { Metadata } from "next";
import Link from "next/link";
import { Card, Chip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me, Overview } from "@/lib/types";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const [me, overview] = await Promise.all([apiGet<Me>("/admin/me"), apiGet<Overview>("/admin/overview")]);
  if (!me.ok) return null; // the layout already handled every failure
  const { user, permissions } = me.data;
  const queues = overview.ok ? overview.data : null;
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      <Card className="space-y-2">
        <h2 className="text-lg font-medium">Signed in as {user.displayName}</h2>
        <p className="text-sm text-text-secondary">
          Roles: {user.roles.join(", ")}. Staff sessions end after 30 minutes without activity, or 12 hours after sign-in.
        </p>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Work queues</h2>
        {!overview.ok ? <p className="text-text-secondary">Queues could not be loaded.</p> : null}
        {queues && queues.pending_requests === null && queues.invites_expiring_24h === null && queues.submissions_awaiting_review === null ? (
          <p className="text-text-secondary">No queues are available for your role.</p>
        ) : null}
        {queues?.pending_requests ? (
          <div>
            <p>
              <Link className="text-info underline" href="/access-requests">{queues.pending_requests.count} pending access {queues.pending_requests.count === 1 ? "request" : "requests"}</Link>
            </p>
            {queues.pending_requests.count === 0 ? <p className="text-sm text-text-secondary">Nothing waiting for a decision.</p> : null}
          </div>
        ) : null}
        {queues && queues.submissions_awaiting_review !== null ? (
          <p>
            <Link className="text-info underline" href="/submissions">{queues.submissions_awaiting_review} {queues.submissions_awaiting_review === 1 ? "submission" : "submissions"} awaiting review</Link>
          </p>
        ) : null}
        {queues && queues.invites_expiring_24h !== null ? (
          <p>
            <Link className="text-info underline" href="/invites?status=open">{queues.invites_expiring_24h} {queues.invites_expiring_24h === 1 ? "invite" : "invites"} expiring within 24 hours</Link>
          </p>
        ) : null}
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Your permissions</h2>
        <ul className="flex flex-wrap gap-2">{permissions.map((p) => <li key={p}><Chip>{p}</Chip></li>)}</ul>
      </Card>
    </div>
  );
}
