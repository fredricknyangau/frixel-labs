import type { Metadata } from "next";
import { Card, Chip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { Me } from "./layout";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const me = await apiGet<Me>("/admin/me");
  if (!me.ok) return null; // the layout already handled every failure
  const { user, permissions } = me.data;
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
        <p className="text-text-secondary">Nothing to show yet. Access requests, invites and submissions arrive in the next releases; until then the operator CLI remains the way to manage them.</p>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Your permissions</h2>
        <ul className="flex flex-wrap gap-2">{permissions.map((p) => <li key={p}><Chip>{p}</Chip></li>)}</ul>
      </Card>
    </div>
  );
}
