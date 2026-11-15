import { SessionPage } from "@/features/learn/session-flow/load";

export const metadata = { title: "Study", robots: { index: false } };
export const dynamic = "force-dynamic";

/** The merged lesson page: a session for the current lesson, review mode once completed, the lock screen when locked. */
export default async function StudyLessonPage({ params, searchParams }: { params: Promise<{ course: string; lesson: string }>; searchParams: Promise<{ again?: string }> }) {
  const { course, lesson } = await params;
  const { again } = await searchParams; // ?again=1: "Study again" on a completed lesson starts a new session instead of review mode
  return <SessionPage course={course} lesson={lesson} again={again === "1"} />;
}
