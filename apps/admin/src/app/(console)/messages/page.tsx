import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { MessagesPage, Me } from "@/lib/types";
import { MessagesTable } from "./messages-table";
import { MessagesToolbar } from "./messages-toolbar";

export const metadata: Metadata = { title: "Messages" };

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "sent", label: "Sent" },
  { key: "dead", label: "Failed" },
] as const;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ status?: string; cursor?: string }> }) {
  const q = await searchParams;
  const status = TABS.some((t) => t.key === q.status) ? q.status! : "all";
  const query = new URLSearchParams({ status, limit: "50" });
  if (q.cursor) query.set("cursor", q.cursor);
  const [res, me] = await Promise.all([apiGet<MessagesPage>(`/admin/messages?${query}`), apiGet<Me>("/admin/me")]);
  const canWrite = me.ok && me.data.permissions.includes("platform.messages:write");

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Messages</h1>
        <p className="m-0 text-sm text-text-secondary">Emails and Telegram alerts the system sent. Recipients are masked and message content is never shown here; content is deleted once a message is sent, and records are kept 90 days.</p>
      </div>
      {canWrite ? <MessagesToolbar /> : null}
      <nav aria-label="Message status" className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/messages?status=${t.key}`} aria-current={t.key === status ? "page" : undefined}
            className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${t.key === status ? "border-accent text-text-primary" : "border-border text-text-secondary hover:text-text-primary"}`}>
            {t.label}
            {res.ok ? <span className="ml-1.5 font-mono text-text-meta">{t.key === "all" ? "" : res.data.counts[t.key === "dead" ? "dead" : t.key]}</span> : null}
          </Link>
        ))}
      </nav>
      {res.ok ? (
        <>
          <MessagesTable items={res.data.items} filtered={status !== "all"} />
          {res.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/messages?status=${status}&cursor=${res.data.next_cursor}`}>Older messages</Link> : null}
        </>
      ) : (
        failureView(res, "messages")
      )}
    </div>
  );
}
