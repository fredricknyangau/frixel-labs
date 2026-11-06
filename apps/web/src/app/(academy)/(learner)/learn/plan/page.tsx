import { PlanForm } from "@/features/study/plan-form";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";

export const metadata = { title: "Plan a session", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Plan() {
  const d = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn/plan") as Dashboard;
  const w = unwrap(await apiGet<{ next: { courseSlug: string; lessonSlug: string; title: string; lessonId: string } | null }>("/academy/me/week"), "/learn/plan") as { next: { courseSlug: string; lessonSlug: string; title: string; lessonId: string } | null };
  const next = w.next ? { ...w.next, outcomes: d.next?.lessonSlug === w.next.lessonSlug ? d.next.outcomes : [] } : null;
  return <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-10"><PlanForm next={next} /></main>;
}
