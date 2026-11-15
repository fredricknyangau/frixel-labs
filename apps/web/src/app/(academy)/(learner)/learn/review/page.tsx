import { ReviewCard } from "@/features/learn/dashboard/review-card";
import { ToolLocked } from "@/features/learn/dashboard/tool-locked";
import type { ReviewItem } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";
import { paths } from "@/lib/routes";

export const metadata = { title: "Review", robots: { index: false } };
export const dynamic = "force-dynamic";

type ToolLockedError = { tool: string; opensWhen: string; have: number; need: number };

export default async function Review() {
  const res = await apiGet<{ items: ReviewItem[]; total: number; upcoming: number }>("/academy/me/review");
  if (!res.ok && res.status === 403 && res.code === "tool_locked") {
    const s = res.details as ToolLockedError;
    return <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow"><ToolLocked title="Review" what="Questions you missed come back after 1, 3, 7, 14 and 30 days, so they stick." state={{ open: false, opensWhen: s.opensWhen, have: s.have, need: s.need }} /></main>;
  }
  const r = unwrap(res, paths.review()) as { items: ReviewItem[]; total: number; upcoming: number };
  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow">
      <h1 className="fx-title mb-4">Review</h1>
      <ReviewCard items={r.items} total={r.total} standalone />
      {r.upcoming > 0 && <p className="mt-3 text-sm text-text-secondary">{r.upcoming} more {r.upcoming === 1 ? "question comes" : "questions come"} back later.</p>}
    </main>
  );
}
