import { MindMap } from "@/features/study/mind-map";
import type { PathMap } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import { redirect } from "next/navigation";

export const metadata = { title: "Learning map", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const d = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn/map") as Dashboard;
  if (!d.path) redirect("/learn");
  const map = unwrap(await apiGet<PathMap>(`/academy/me/paths/${encodeURIComponent(d.path.slug)}/map`), "/learn/map") as PathMap;
  return <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-10"><MindMap map={map} /></main>;
}
