import { redirect } from "next/navigation";
import { groupModules } from "@/features/learn/modules";
import { RoadmapView } from "@/features/learn/roadmap/roadmap-view";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import type { PathMap, Week } from "@/features/study/types";

export const metadata = { title: "Roadmap", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const d = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn/map") as Dashboard;
  if (!d.path) redirect("/learn");
  const map = unwrap(await apiGet<PathMap>(`/academy/me/paths/${encodeURIComponent(d.path.slug)}/map`), "/learn/map") as PathMap;
  const week = await apiGet<Week>("/academy/me/week");
  const course = map.courses.find((c) => c.enrolled && !c.optional && c.lessons.length > 0) ?? map.courses.find((c) => c.enrolled && c.lessons.length > 0);
  const modules = course ? groupModules(course.lessons) : [];
  const next = week.ok ? week.data.next : null;
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-10 pt-6 focus:outline-none medium:px-5 medium:pb-16 medium:pt-8">
      {modules.length === 0 ? <p className="text-text-secondary">No lessons are available to you yet.</p> : (
        <RoadmapView title="Prompt engineering" modules={modules} capstone={map.capstone} current={next ? { code: next.code, title: next.title } : null} />
      )}
    </main>
  );
}
