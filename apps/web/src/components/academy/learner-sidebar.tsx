import { apiGet } from "@/lib/api";
import { SidebarNav } from "@/features/learn/sidebar/sidebar-nav";
import type { Week } from "@/features/study/types";

/** Server wrapper: fetches only what the sidebar shows (name, review-due count, current-lesson code). */
export async function LearnerSidebar({ name }: { name: string }) {
  const week = await apiGet<Week>("/academy/me/week");
  const w = week.ok ? week.data : null;
  return <SidebarNav name={name} reviewDue={w?.reviewDue ?? 0} lessonCode={w?.next?.code ?? null} />;
}
