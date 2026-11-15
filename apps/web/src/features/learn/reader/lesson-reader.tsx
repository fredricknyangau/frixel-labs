"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotebookPage } from "@/components/notebook";
import { Modal } from "@/features/learn/shell/modal";
import { useMedium } from "@/features/learn/shell/use-media";
import { apiSend } from "@/lib/client-api";
import { ARTICLE_ID, ReaderArticle, ReaderNav, ReaderProgress, usePagedReader, usePlainReading } from "./paged";
import { useReadAloud } from "./read-aloud";
import { ReadingTools } from "./reading-tools";
import type { LessonPayload } from "../types";

/**
 * Lesson reader, one section per page (journey v2), as the reader view of a lesson: review mode of the merged page, and the page a
 * learner sees when they open a lesson outside a session. Page 0 is "What you will learn" plus any text before the first `##`;
 * each `##` section is a page; the last page holds the takeaways, the quiz and the review panel.
 *
 * The state and the page turn live in `paged.tsx`, shared with the study session's Focus step. The reading controls (pages, listen,
 * plain reading) are in a tools panel beside the paper: fixed on a wide screen (only the paper scrolls), a sheet on a phone. There is
 * no floating toolbar. The article is ONE server-produced HTML string (ADR-0013), rendered whole so read-aloud, code copy and section
 * links keep working; pages are shown by setting `hidden` on its top-level children. Without JavaScript nothing is hidden and the
 * lesson reads as one scroll. Next turns the page like a book; Previous turns it back. Reduced motion gets a short fade.
 */
export function LessonReader({ data, assessmentSlot, finishSlot, plainInitial }: { data: LessonPayload; assessmentSlot: React.ReactNode; finishSlot: React.ReactNode; plainInitial: boolean }) {
  const { lesson } = data;
  const router = useRouter();
  const medium = useMedium();
  const [sheet, setSheet] = useState(false);
  const ra = useReadAloud(ARTICLE_ID);
  const { sheetRef, bookRef, liveRef, ...r } = usePagedReader({ lesson, courseSlug: data.course.slug, lastLabel: data.assessment ? "Check yourself" : "Finish this lesson", blocked: sheet });
  const { plain, toggle } = usePlainReading(plainInitial, () => router.refresh(), async (next) => (await apiSend("PUT", "/academy/me/preferences", { plainReading: next })).ok);
  const sections = lesson.toc.filter((t) => t.level === 2);
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).replaceAll("/", " / ");
  const tools = <ReadingTools r={r} ra={ra} sections={sections} plain={plain} onTogglePlain={toggle} jumpLabel="Jump to the last page" />;

  return (
    <div data-reading={plain ? "plain" : "notebook"} data-paged={r.ready ? "true" : undefined} className="flex flex-wrap items-start gap-6">
      <div className="min-w-0 flex-[999_1_600px]">
        <header className="fx-card mb-4">
          <p className="eyebrow"><span className="medium:hidden">Lesson {lesson.position.index} of {lesson.position.total}</span><span className="hidden medium:inline">{data.course.title} · {data.module.title} · Lesson {lesson.position.index} of {lesson.position.total}</span></p>
          <h1 id="lesson-title" className="fx-title mt-3">{lesson.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-sm text-text-secondary">About {lesson.estimatedMinutes} minutes (an estimate)</p>
            <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-4 text-sm font-medium text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent medium:hidden">Reading tools</button>
          </div>
        </header>

        <ReaderProgress r={r} />

        <div ref={bookRef} className="book scroll-mt-32">
          <NotebookPage ref={sheetRef} className="sheet" dateLine={<><span>Date <span className="date-ink">{today}</span></span><span className="fx-mono-label">LESSON {lesson.position.index} OF {lesson.position.total}</span></>}>
            <article aria-labelledby="lesson-title">
              {/* The quiz and the review panel sit on the last page, below the takeaways, on the same paper. */}
              <ReaderArticle r={r} ra={ra} data={data} lastPageExtra={<>{assessmentSlot}{finishSlot}</>} />
            </article>
          </NotebookPage>
        </div>

        <ReaderNav r={r} liveRef={liveRef} />
      </div>

      {medium ? (
        <aside id="reading-tools" aria-label="Reading tools" className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 rounded-xl border border-neutral-4 p-5 medium:sticky medium:top-[calc(var(--app-bar-h)+1rem)] medium:max-h-[calc(100dvh-var(--app-bar-h)-2rem)] medium:overflow-y-auto">
          <h2 className="m-0 fx-mono-label font-medium text-fx-subtle">READING TOOLS</h2>
          {tools}
        </aside>
      ) : (
        <Modal open={sheet} onClose={() => setSheet(false)} label="Reading tools" variant="sheet">
          <aside id="reading-tools" aria-label="Reading tools" className="flex flex-col gap-4 p-4">
            <div className="flex items-center justify-between"><span aria-hidden="true" className="h-1 w-10 rounded-full bg-neutral-4" /><button type="button" autoFocus onClick={() => setSheet(false)} className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-4 text-sm font-medium">Close</button></div>
            {tools}
          </aside>
        </Modal>
      )}
    </div>
  );
}
