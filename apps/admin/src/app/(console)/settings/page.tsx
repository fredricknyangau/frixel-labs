import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { OwnSession } from "@/lib/types";
import { RevokeSession } from "./session-actions";

export const metadata: Metadata = { title: "Your sessions" };

const when = (iso: string) => iso.slice(0, 16).replace("T", " ");

export default async function SessionsPage() {
  const res = await apiGet<{ items: OwnSession[] }>("/admin/sessions");
  if (!res.ok) return <div className="space-y-4"><h1 className="text-2xl font-semibold tracking-tight">Your sessions</h1><Alert>Your sessions could not be loaded.</Alert></div>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Your sessions</h1>
      <p className="text-text-secondary">Everywhere you are signed in. Revoke any you do not recognise. Sessions end after 30 minutes without activity.</p>
      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Your active sessions</caption>
          <thead className="bg-surface-1 text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Signed in (UTC)</th>
              <th scope="col" className="px-3 py-2 font-medium">Last active (UTC)</th>
              <th scope="col" className="px-3 py-2 font-medium">Ends no later than (UTC)</th>
              <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {res.data.items.map((s) => (
              <tr key={s.id} className="border-t border-border align-top">
                <td className="px-3 py-2 font-mono text-xs">{when(s.createdAt)}</td>
                <td className="px-3 py-2 font-mono text-xs">{when(s.lastSeenAt)}</td>
                <td className="px-3 py-2 font-mono text-xs">{when(s.absoluteExpiresAt)}</td>
                <td className="px-3 py-2 text-right">{s.current ? <span className="font-mono text-xs text-text-secondary">this session</span> : <RevokeSession id={s.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
