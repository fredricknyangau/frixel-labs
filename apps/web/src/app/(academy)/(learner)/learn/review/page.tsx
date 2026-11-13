import { ReviewCard } from "@/features/learn/dashboard/review-card";
import type { ReviewItem } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Review", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Review() {
  const r = unwrap(await apiGet<{ items: ReviewItem[]; total: number; upcoming: number }>("/academy/me/review"), "/learn/review") as { items: ReviewItem[]; total: number; upcoming: number };
  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow">
      <h1 className="fx-title mb-4">Review</h1>
      <ReviewCard items={r.items} total={r.total} />
      {r.upcoming > 0 && <p className="mt-3 text-sm text-text-secondary">{r.upcoming} more {r.upcoming === 1 ? "question comes" : "questions come"} back later.</p>}
    </main>
  );
}
