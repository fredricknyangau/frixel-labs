import type { Metadata } from "next";
import { Alert, Card, EmptyState, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { eatDateTime } from "@/lib/format";
import type { OwnSession } from "@/lib/types";
import { RevokeSession } from "./session-actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const res = await apiGet<{ items: OwnSession[] }>("/admin/sessions");
  if (!res.ok) return <div className="space-y-4"><h1 className="text-2xl font-semibold tracking-tight">Settings</h1><Alert>Your sessions could not be loaded.</Alert></div>;
  const current = res.data.items.find((s) => s.current);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Card className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-medium">Two-step sign-in</h2>
          <StatusPill status={current?.mfaVerified ? "active" : "warning"} label={current?.mfaVerified ? "Authenticator verified" : "Not verified"} />
        </div>
        <p className="text-sm text-text-secondary">Staff sign in with a password and an authenticator code. Sessions end after 30 minutes without activity and after 12 hours at most. To reset a lost authenticator, ask an admin (Team &amp; access).</p>
      </Card>
      <section className="space-y-3" aria-labelledby="sessions-heading">
        <h2 id="sessions-heading" className="text-base font-medium">Your sessions</h2>
        <p className="text-sm text-text-secondary">Everywhere you are signed in. Revoke any you do not recognise.</p>
        {res.data.items.length === 0 ? (
          <EmptyState title="No sessions" description="Nothing to show." />
        ) : (
          <div role="region" aria-label="Your active sessions" tabIndex={0} className="overflow-x-auto rounded-[10px] border border-border-card bg-surface-0">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <caption className="sr-only">Your active sessions</caption>
              <thead>
                <tr className="border-b border-border-card">
                  {["Signed in (EAT)", "Last active (EAT)", "Ends no later than (EAT)"].map((h) => (
                    <th key={h} scope="col" className="h-[34px] px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-meta">{h}</th>
                  ))}
                  <th scope="col" className="h-[34px] px-3.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171717]">
                {res.data.items.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3.5 py-2.5 font-mono text-xs">{eatDateTime(s.createdAt)}</td>
                    <td className="px-3.5 py-2.5 font-mono text-xs">{eatDateTime(s.lastSeenAt)}</td>
                    <td className="px-3.5 py-2.5 font-mono text-xs">{eatDateTime(s.absoluteExpiresAt)}</td>
                    <td className="px-3.5 py-2.5 text-right">{s.current ? <span className="font-mono text-xs text-text-secondary">this session</span> : <RevokeSession id={s.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
