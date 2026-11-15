import { redirectLegacy } from "@/lib/legacy-redirect-page";
import { LEGACY_PATHS } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Old lesson address: forwards (308, query kept) to the merged lesson page. */
export default async function OldLessonPage({ params, searchParams }: { params: Promise<{ course: string; lesson: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { course, lesson } = await params;
  redirectLegacy(`${LEGACY_PATHS.courses}/${encodeURIComponent(course)}/${encodeURIComponent(lesson)}`, await searchParams);
}
