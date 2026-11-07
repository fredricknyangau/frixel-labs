import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { Assessment } from "@/features/learn/reader/assessment";
import { LessonReader } from "@/features/learn/reader/lesson-reader";
import { FinishChecklist } from "@/features/learn/reader/progress-controls";
import { unwrap, apiGet } from "@/features/learn/session";
import type { AssessmentPayload, AttemptView, LessonPayload } from "@/features/learn/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lesson", robots: { index: false } };

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson } = await params;
  const base = `/learn/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`;
  const here = `/learn/courses/${course}/${lesson}`;

  const res = await apiGet<LessonPayload>(base);
  const data = unwrap(res, here, { conflict: "return" });
  if ("conflict" in data) {
    const missing = ((res.ok ? null : (res.details as { lessons?: { slug: string; title: string }[]; courses?: { slug: string; title: string }[] })) ?? {});
    const list = [...(missing.lessons ?? []), ...(missing.courses ?? [])];
    return (
      <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-3xl flex-1 py-12 focus:outline-none">
        <h1 className="text-h3 font-medium">This lesson is locked</h1>
        <p className="mt-3 text-text-secondary">Complete the earlier lessons first{list.length ? `: ${list.map((l) => l.title).join(", ")}` : ""}.</p>
        <Link href={`/learn/courses/${course}`} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-canvas">Back to the course outline</Link>
      </main>
    );
  }
  const lessonData = data as LessonPayload;

  const prefs = await apiGet<{ plainReading: boolean }>("/academy/me/preferences");
  let quiz: React.ReactNode = null;
  let quizPassed = false;
  if (lessonData.assessment) {
    const a = unwrap(await apiGet<AssessmentPayload>(`${base}/assessment`), here) as AssessmentPayload;
    const h = unwrap(await apiGet<{ items: AttemptView[] }>(`${base}/assessment/attempts?limit=20`), here) as { items: AttemptView[] };
    quizPassed = h.items.some((x) => x.passed);
    quiz = <Assessment courseSlug={course} lessonSlug={lesson} data={a} history={h.items} toc={lessonData.lesson.toc} />;
  }

  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-6 focus:outline-none md:py-10">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-text-secondary">
        <Link href="/learn" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Dashboard</Link> / <Link href={`/learn/courses/${course}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{lessonData.course.title}</Link>
      </nav>
      <div className="mb-4"><DraftBanner reviewStatus={lessonData.lesson.reviewStatus} /></div>
      <LessonReader
        data={lessonData}
        plainInitial={prefs.ok ? prefs.data.plainReading : false}
        assessmentSlot={quiz}
        finishSlot={<FinishChecklist courseSlug={course} lessonSlug={lesson} initialStatus={lessonData.progress.status} hasAssessment={!!lessonData.assessment} quizPassed={quizPassed} next={lessonData.next} previous={lessonData.previous} nextStepHtml={lessonData.lesson.nextStepHtml} />}
      />
    </main>
  );
}
