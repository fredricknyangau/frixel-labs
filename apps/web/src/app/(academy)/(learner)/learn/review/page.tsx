import { ReviewBoard } from "@/features/study/review-board";
import type { ReviewItem } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Review", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Review() {
  const r = unwrap(await apiGet<{ items: ReviewItem[]; total: number; upcoming: number }>("/academy/me/review"), "/learn/review") as { items: ReviewItem[]; total: number; upcoming: number };
  return <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-10"><ReviewBoard {...r} /></main>;
}
