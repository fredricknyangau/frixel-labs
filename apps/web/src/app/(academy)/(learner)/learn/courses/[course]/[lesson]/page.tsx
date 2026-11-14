import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { Assessment } from "@/features/learn/reader/assessment";
import { LessonReader } from "@/features/learn/reader/lesson-reader";
import { FinishChecklist } from "@/features/learn/reader/progress-controls";
import { unwrap, apiGet } from "@/features/learn/session";
import type { AssessmentPayload, AttemptView, LessonPayload } from "@/features/learn/types";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lesson", robots: { index: false } };

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson } = await params;
  const base = `/learn/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`;
  const here = `/learn/courses/${course}/${lesson}`;

  const res = await apiGet<LessonPayload>(base);
  // Two ways a lesson is closed: authored prerequisites (409 prerequisite_not_met) and path order (403 lesson_locked).
  const locked = !res.ok && (res.status === 409 || (res.status === 403 && res.code === "lesson_locked"));
  if (!res.ok && !locked) unwrap(res, here); // 401 signs in, 404 is not found, anything else throws
  if (locked && !res.ok) {
    const d = (res.details ?? {}) as { lessons?: { slug: string; title: string }[]; courses?: { slug: string; title: string }[]; lesson?: { slug: string; title: string } | null };
    const lessons = d.lessons?.length ? d.lessons : d.lesson ? [d.lesson] : []; // `lesson` is the first of `lessons`: never list it twice
    return (
      <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow gap-3">
        <h1 className="fx-title">This lesson is locked</h1>
        {lessons.length > 0 ? (
          <p className="text-text-secondary">Complete {lessons.map((l, i) => <span key={l.slug}>{i > 0 ? ", " : ""}<Link href={`/learn/courses/${course}/${l.slug}`} className="text-text-primary underline underline-offset-4">{l.title}</Link></span>)} first.</p>
        ) : (
          <p className="text-text-secondary">Complete the earlier lessons first{d.courses?.length ? `: ${d.courses.map((c) => c.title).join(", ")}` : ""}.</p>
        )}
        <div><Button shape="md" href={`/learn/courses/${course}`} className="mt-3">Back to the course outline</Button></div>
      </main>
    );
  }
  const data = res.ok ? res.data : null;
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
    <main id="main-content" tabIndex={-1} className="fx-page">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-text-secondary">
        <Link href="/learn/map" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Roadmap</Link> / <Link href={`/learn/courses/${course}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{lessonData.course.title}</Link> / <span aria-current="page">{lessonData.lesson.title}</span>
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
