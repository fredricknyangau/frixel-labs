"use client";

import { useRouter } from "next/navigation";
import { NotebookPage } from "@/components/notebook";
import { apiSend } from "@/lib/client-api";
import { ARTICLE_ID, OutlineAside, ReaderArticle, ReaderNav, ReaderProgress, ReaderToolbar, usePagedReader, usePlainReading } from "./paged";
import { useReadAloud } from "./read-aloud";
import type { LessonPayload } from "../types";

/**
 * Lesson reader, one section per page (journey v2), as the reader view of a lesson: review mode of the merged page, and the page a
 * learner sees when they open a lesson outside a session. Page 0 is "What you will learn" plus any text before the first `##`;
 * each `##` section is a page; the last page holds the takeaways, the quiz and the finish checklist.
 *
 * The state and the page turn live in `paged.tsx`, shared with the study session's Focus step. The article is ONE server-produced
 * HTML string (ADR-0013), rendered whole so read-aloud, code copy and section links keep working; pages are shown by setting
 * `hidden` on its top-level children. Without JavaScript nothing is hidden and the lesson reads as one scroll. Next turns the page
 * like a book (a copy of the old page lifts from the right edge over the spine); Previous turns it back. Reduced motion gets a short
 * fade. The page is saved on this device per lesson.
 */
export function LessonReader({ data, assessmentSlot, finishSlot, plainInitial }: { data: LessonPayload; assessmentSlot: React.ReactNode; finishSlot: React.ReactNode; plainInitial: boolean }) {
  const { lesson } = data;
  const router = useRouter();
  const ra = useReadAloud(ARTICLE_ID);
  const { sheetRef, bookRef, liveRef, ...r } = usePagedReader({ lesson, courseSlug: data.course.slug, lastLabel: data.assessment ? "Check yourself" : "Finish this lesson" });
  const { plain, toggle } = usePlainReading(plainInitial, () => router.refresh(), async (next) => (await apiSend("PUT", "/academy/me/preferences", { plainReading: next })).ok);
  const sections = lesson.toc.filter((t) => t.level === 2);
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).replaceAll("/", " / ");

  return (
    <div data-reading={plain ? "plain" : "notebook"} data-paged={r.ready ? "true" : undefined} className="expanded:grid expanded:grid-cols-[14rem_minmax(0,1fr)] expanded:gap-8">
      <OutlineAside r={r} />

      <div className="min-w-0">
        <header className="fx-card mb-4">
          <p className="eyebrow"><span className="medium:hidden">Lesson {lesson.position.index} of {lesson.position.total}</span><span className="hidden medium:inline">{data.course.title} · {data.module.title} · Lesson {lesson.position.index} of {lesson.position.total}</span></p>
          <h1 id="lesson-title" className="fx-title mt-3">{lesson.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-sm text-text-secondary">About {lesson.estimatedMinutes} minutes (an estimate)</p>
          </div>
        </header>

        <ReaderToolbar r={r} ra={ra} sections={sections} plain={plain} onTogglePlain={toggle} />
        <ReaderProgress r={r} />

        <div ref={bookRef} className="book scroll-mt-32">
          <NotebookPage ref={sheetRef} className="sheet" dateLine={<><span>Date <span className="date-ink">{today}</span></span><span className="fx-mono-label">LESSON {lesson.position.index} OF {lesson.position.total}</span></>}>
            <article aria-labelledby="lesson-title">
              {/* The quiz and the finish checklist sit on the last page, below the takeaways, on the same paper. */}
              <ReaderArticle r={r} ra={ra} data={data} lastPageExtra={<>{assessmentSlot}{finishSlot}</>} />
            </article>
          </NotebookPage>
        </div>

        <ReaderNav r={r} liveRef={liveRef} />
      </div>
    </div>
  );
}
