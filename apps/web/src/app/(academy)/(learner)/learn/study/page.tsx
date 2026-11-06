import { redirect } from "next/navigation";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Week } from "@/features/study/types";

export const dynamic = "force-dynamic";

/** "04 Study" / "05 Quiz" tabs: go to the lesson the learner should be on (or the dashboard). */
export default async function Study({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  const w = unwrap(await apiGet<Week>("/academy/me/week"), "/learn/study") as Week;
  if (!w.next) redirect("/learn");
  redirect(`/learn/courses/${w.next.courseSlug}/${w.next.lessonSlug}${to === "quiz" ? "#quiz" : ""}`);
}
