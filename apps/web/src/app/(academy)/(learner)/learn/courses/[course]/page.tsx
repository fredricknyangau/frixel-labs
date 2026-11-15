import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DraftBanner } from "@/features/learn/draft-banner";
import { StateBadge } from "@/features/learn/state-badge";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Outline } from "@/features/learn/types";
import { ProgressRing } from "@/components/notebook";
import { paths, routes } from "@/lib/routes";
import { courseApiPath } from "@/lib/api-paths";

export const dynamic = "force-dynamic";
export const metadata = { title: "Course", robots: { index: false } };

/** A course as a plain outline: the intro, where to continue, and the lessons by module. The roadmap lives on /learn/map. */
export default async function CoursePage({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  const o = unwrap(await apiGet<Outline>(courseApiPath(course)), paths.course(course)) as Outline;

  return (
    <main id="main-content" tabIndex={-1} className="fx-page">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href={routes.mapHref()} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Roadmap</Link> / {o.course.title}</nav>
      <h1 className="fx-title mt-3">{o.course.title}</h1>
      <p className="mt-3 max-w-2xl text-lead text-text-secondary text-pretty">{o.course.summary}</p>
      <div className="mt-4 max-w-2xl space-y-3">
        {o.course.statusLabel && <p className="text-sm font-medium">{o.course.statusLabel}</p>}
        <DraftBanner reviewStatus={o.course.reviewStatus} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {o.resume && <Button shape="md" href={routes.lessonHref(o.course.slug, o.resume.lessonSlug)} size="lg" className="!h-auto min-h-12 !whitespace-normal py-3 text-center">Continue: {o.resume.title}</Button>}
        <ProgressRing value={o.progress.completed} max={Math.max(1, o.progress.total)} label="lessons completed. Progress is a navigation aid, not a measure of mastery." />
      </div>
      {o.course.locked && (
        <p role="note" className="mt-4 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm">This course is locked until you complete: {o.course.unmetCourses.map((c) => c.title).join(", ")}.</p>
      )}

      <section aria-labelledby="outline-h" className="mt-10 flex flex-col gap-6">
        <div>
          <h2 id="outline-h" className="text-h3 font-medium">Lessons</h2>
          <p className="mt-1 text-sm text-text-secondary">The whole path and what opens next are on the <Link href={routes.mapHref()} className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4">roadmap</Link>.</p>
        </div>
        {o.modules.map((m) => (
          <section key={m.slug} aria-labelledby={`m-${m.slug}`} className="flex flex-col gap-2">
            <h3 id={`m-${m.slug}`} className="text-base font-semibold">{m.title}</h3>
            {m.summary && <p className="max-w-2xl text-sm text-text-secondary">{m.summary}</p>}
            <ol className="flex flex-col gap-2">
              {m.lessons.map((l) => (
                <li key={l.slug}>
                  <Link href={routes.lessonHref(o.course.slug, l.slug)} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border p-3 no-underline hover:border-neutral-4">
                    <span className="min-w-0 font-medium text-balance">{l.title}</span>
                    <span className="flex items-center gap-3"><span className="fx-mono-label text-text-secondary">~{l.estimatedMinutes} min</span><StateBadge state={l.state} /></span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </section>
    </main>
  );
}
