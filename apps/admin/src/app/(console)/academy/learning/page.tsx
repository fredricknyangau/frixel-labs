import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { AcademyCoursesResponse, LessonInsightsResponse, QuestionInsight } from "@/lib/types";
import { LessonsTable, QuestionsTable } from "./learning-tables";

export const metadata: Metadata = { title: "Learning" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function LearningPage({ searchParams }: { searchParams: Promise<{ course?: string; from?: string; to?: string }> }) {
  const q = await searchParams;
  const courses = await apiGet<AcademyCoursesResponse>("/admin/academy/courses");
  if (!courses.ok) return failureView(courses, "the course catalogue");
  const list = courses.data.courses;
  const slug = list.some((c) => c.slug === q.course) ? q.course! : (list[0]?.slug ?? null);
  const from = q.from && DAY.test(q.from) ? q.from : undefined;
  const to = q.to && DAY.test(q.to) ? q.to : undefined;

  let body: React.ReactNode = null;
  let windowLabel = "";
  if (slug) {
    const query = new URLSearchParams({ course: slug });
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    const [lessons, questions] = await Promise.all([
      apiGet<LessonInsightsResponse>(`/admin/academy/insights/lessons?${query}`),
      apiGet<{ items: QuestionInsight[] }>(`/admin/academy/insights/questions?course=${encodeURIComponent(slug)}&limit=10`),
    ]);
    if (!lessons.ok) {
      body = lessons.status === 400 ? <Alert>That date range is not valid. Use dates up to one year apart, with the start before the end.</Alert> : failureView(lessons, "learning signals");
    } else {
      windowLabel = `${lessons.data.window.from} to ${lessons.data.window.to}`;
      const any = lessons.data.lessons.some((l) => l.learners_started > 0 || l.attempts > 0);
      body = (
        <>
          <section aria-labelledby="h-lessons" className="flex flex-col gap-2.5">
            <h2 id="h-lessons" className="m-0 text-[15px] font-semibold">Lessons, {windowLabel}</h2>
            <p className="m-0 text-xs text-text-secondary">Learners who first opened each lesson in this window (Nairobi days), and what share finished it. Quiz figures count attempts made in the window.</p>
            {!any ? <p className="m-0 text-sm text-text-secondary">No learner activity in this window.</p> : null}
            <LessonsTable lessons={lessons.data.lessons} hasWindowData={true} />
          </section>
          <section aria-labelledby="h-questions" className="flex flex-col gap-2.5">
            <h2 id="h-questions" className="m-0 text-[15px] font-semibold">Most-missed questions</h2>
            <p className="m-0 text-xs text-text-secondary">All time, on the live lesson versions. Aggregates only: no learner is identified.</p>
            {questions.ok ? <QuestionsTable items={questions.data.items} /> : failureView(questions, "question signals")}
          </section>
        </>
      );
    }
  }

  return (
    <div className="flex flex-col gap-5 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Learning</h1>
        <p className="m-0 text-sm text-text-secondary">Where learners drop off and which questions trip them up. Built from lesson progress and quiz attempts only; journals, notes and study sessions are never used.</p>
      </div>
      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="course" className="block text-xs font-medium text-text-secondary">Course</label>
          <select id="course" name="course" defaultValue={slug ?? ""} className="block min-h-[34px] rounded-md border border-border bg-surface-1 px-3 text-sm">
            {list.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="from" className="block text-xs font-medium text-text-secondary">From</label>
          <input id="from" name="from" type="date" defaultValue={from ?? ""} className="block min-h-[34px] rounded-md border border-border bg-[#0A0A0A] px-3 text-sm" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="to" className="block text-xs font-medium text-text-secondary">To</label>
          <input id="to" name="to" type="date" defaultValue={to ?? ""} className="block min-h-[34px] rounded-md border border-border bg-[#0A0A0A] px-3 text-sm" />
        </div>
        <button type="submit" className="min-h-[34px] rounded-md border border-border bg-surface-1 px-4 text-sm hover:bg-surface-2">Apply</button>
      </form>
      {slug ? body : <Alert tone="info">No courses are published yet.</Alert>}
    </div>
  );
}
