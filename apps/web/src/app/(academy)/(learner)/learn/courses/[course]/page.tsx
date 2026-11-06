import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DraftBanner } from "@/features/learn/draft-banner";
import { PathRoadmap, type RoadmapNode } from "@/features/learn/roadmap/path-roadmap";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Outline } from "@/features/learn/types";
import { ProgressRing } from "@/components/notebook";

export const dynamic = "force-dynamic";
export const metadata = { title: "Course roadmap", robots: { index: false } };

export default async function CourseRoadmapPage({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  const o = unwrap(await apiGet<Outline>(`/learn/courses/${encodeURIComponent(course)}`), `/learn/courses/${course}`) as Outline;
  const path = o.roadmap[0];
  const resumeSlug = o.resume?.lessonSlug;

  const courseNodes: RoadmapNode[] = (path?.nodes ?? []).map((n) => ({
    id: `course-${n.slug}`, title: n.title, state: n.state, estimate: n.estimateMinutes, outcomes: n.outcomes, requires: [], optional: n.optional,
    href: n.enrolled ? `/learn/courses/${n.slug}` : undefined, note: !n.enrolled ? "No access to this course yet." : n.current ? "You are viewing this course." : undefined,
  }));
  const groups = o.modules.map((m) => ({
    id: m.slug, title: m.title, summary: m.summary,
    nodes: m.lessons.map<RoadmapNode>((l) => ({
      id: l.slug, title: l.title, state: l.state, estimate: l.estimatedMinutes, outcomes: l.outcomes, requires: l.requires.map((r) => r.title),
      href: `/learn/courses/${o.course.slug}/${l.slug}`, hasQuiz: l.hasAssessment, milestones: l.milestones,
      why: l.slug === resumeSlug ? o.resume?.reason : undefined,
    })),
  }));
  const cap = path?.capstone;

  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href="/learn" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Dashboard</Link> / {o.course.title}</nav>
      <h1 className="mt-3 text-h2 font-medium text-balance">{o.course.title}</h1>
      <p className="mt-3 max-w-2xl text-lead text-text-secondary text-pretty">{o.course.summary}</p>
      <div className="mt-4 max-w-2xl space-y-3">
        {o.course.statusLabel && <p className="text-sm font-medium">{o.course.statusLabel}</p>}
        <DraftBanner reviewStatus={o.course.reviewStatus} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {o.resume && <Button href={`/learn/courses/${o.course.slug}/${o.resume.lessonSlug}`} size="lg" className="!h-auto min-h-12 !whitespace-normal py-3 text-center">Continue: {o.resume.title}</Button>}
        <ProgressRing value={o.progress.completed} max={Math.max(1, o.progress.total)} label="lessons completed. Progress is a navigation aid, not a measure of mastery." />
      </div>
      {o.course.locked && (
        <p role="note" className="mt-4 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm">This course is locked until you complete: {o.course.unmetCourses.map((c) => c.title).join(", ")}.</p>
      )}

      <section aria-labelledby="road-h" className="mt-10">
        <h2 id="road-h" className="text-h3 font-medium">Roadmap{path ? `: ${path.title}` : ""}</h2>
        {path && <p className="mt-1 max-w-2xl text-sm text-text-secondary">Path outcome: {path.outcome}</p>}
        <div className="mt-4">
          <PathRoadmap
            label={`${o.course.title} roadmap`}
            courses={courseNodes.length > 1 ? courseNodes : []}
            groups={groups}
            capstone={cap ? { title: cap.title, href: `/learn/capstone/${cap.slug}`, started: cap.started, milestones: cap.milestones.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ id: l.slug, title: l.title })) })) } : null}
          />
        </div>
      </section>
    </main>
  );
}
