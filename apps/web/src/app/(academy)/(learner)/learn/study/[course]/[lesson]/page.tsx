import { SessionPage } from "@/features/learn/session-flow/load";

export const metadata = { title: "Study", robots: { index: false } };
export const dynamic = "force-dynamic";

/** The merged lesson page: a session for the current lesson, review mode once completed, the lock screen when locked. */
export default async function StudyLessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson } = await params;
  return <SessionPage course={course} lesson={lesson} />;
}
