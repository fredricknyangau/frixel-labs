import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { FeedbackItem, Me } from "@/lib/types";
import { FeedbackTable } from "./feedback-table";

export const metadata: Metadata = { title: "Feedback" };

const TABS = [
  { key: "new", label: "New" },
  { key: "planned", label: "Planned" },
  { key: "done", label: "Done" },
  { key: "wont_do", label: "Won't do" },
  { key: "all", label: "All" },
] as const;

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string; cursor?: string }> }) {
  const q = await searchParams;
  const status = TABS.some((t) => t.key === q.status) ? q.status! : "new";
  const query = new URLSearchParams({ status, limit: "25" });
  if (q.cursor) query.set("cursor", q.cursor);
  const [res, me] = await Promise.all([apiGet<{ items: FeedbackItem[]; next_cursor: string | null }>(`/admin/academy/feedback?${query}`), apiGet<Me>("/admin/me")]);
  const canTriage = me.ok && me.data.permissions.includes("academy.feedback:triage");

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Feedback</h1>
        <p className="m-0 text-sm text-text-secondary">Notes learners sent from the Academy sidebar. Triage each one so nothing is lost. Your note is for staff only.</p>
      </div>
      <nav aria-label="Feedback status" className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/academy/feedback?status=${t.key}`} aria-current={t.key === status ? "page" : undefined}
            className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${t.key === status ? "border-accent text-text-primary" : "border-border text-text-secondary hover:text-text-primary"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {res.ok ? (
        <>
          <FeedbackTable items={res.data.items} status={status} canTriage={canTriage} />
          {res.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/academy/feedback?status=${status}&cursor=${res.data.next_cursor}`}>Older feedback</Link> : null}
        </>
      ) : (
        failureView(res, "feedback")
      )}
    </div>
  );
}
