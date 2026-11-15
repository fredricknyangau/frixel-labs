import { redirect } from "next/navigation";
import { groupModules } from "@/features/learn/modules";
import { RoadmapView } from "@/features/learn/roadmap/roadmap-view";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import type { PathMap, Week } from "@/features/study/types";
import { paths } from "@/lib/routes";
import { dashboardApiPath } from "@/lib/api-paths";

export const metadata = { title: "Roadmap", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const d = unwrap(await apiGet<Dashboard>(dashboardApiPath()), paths.map()) as Dashboard;
  if (!d.path) redirect(paths.learn());
  const map = unwrap(await apiGet<PathMap>(`/academy/me/paths/${encodeURIComponent(d.path.slug)}/map`), paths.map()) as PathMap;
  const week = await apiGet<Week>("/academy/me/week");
  const course = map.courses.find((c) => c.enrolled && !c.optional && c.lessons.length > 0) ?? map.courses.find((c) => c.enrolled && c.lessons.length > 0);
  const modules = course ? groupModules(course.lessons) : [];
  const next = week.ok ? week.data.next : null;
  return (
    <main id="main-content" tabIndex={-1} className="fx-page">
      {modules.length === 0 ? <p className="text-text-secondary">No lessons are available to you yet.</p> : (
        <RoadmapView title={map.path.title} outcome={map.path.outcome ?? null} modules={modules} capstone={map.capstone} current={next ? { code: next.code, title: next.title, started: course?.lessons.find((l) => l.id === next.lessonId)?.state === "in_progress" } : null} />
      )}
    </main>
  );
}
