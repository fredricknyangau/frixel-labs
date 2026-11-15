import { LessonView } from "@/features/learn/lesson-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lesson", robots: { index: false } };

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson } = await params;
  return <LessonView course={course} lesson={lesson} />;
}
