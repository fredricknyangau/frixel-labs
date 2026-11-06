import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DraftBanner } from "@/features/learn/draft-banner";
import { StateBadge } from "@/features/learn/state-badge";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Outline } from "@/features/learn/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Course", robots: { index: false } };

export default async function CourseOutlinePage({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  const o = unwrap(await apiGet<Outline>(`/learn/courses/${encodeURIComponent(course)}`), `/learn/courses/${course}`) as Outline;
  const pct = o.progress.total ? Math.round((o.progress.completed / o.progress.total) * 100) : 0;

  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href="/learn" className="underline-offset-4 hover:underline">Dashboard</Link> / {o.course.title}</nav>
      <h1 className="mt-3 text-h2 font-medium text-balance">{o.course.title}</h1>
      <p className="mt-3 max-w-2xl text-lead text-text-secondary text-pretty">{o.course.summary}</p>
      <div className="mt-4 space-y-3 max-w-2xl">
        {o.course.statusLabel && <p className="text-sm font-medium">{o.course.statusLabel}</p>}
        <DraftBanner reviewStatus={o.course.reviewStatus} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        {o.resume && <Button href={`/learn/courses/${o.course.slug}/${o.resume.lessonSlug}`} size="lg">Continue: {o.resume.title}</Button>}
        <p className="text-sm"><span className="font-mono">{o.progress.completed}/{o.progress.total}</span> lessons completed ({pct}%). Progress is a navigation aid, not a measure of mastery.</p>
      </div>
      {o.course.locked && (
        <p role="note" className="mt-4 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm">
          This course is locked until you complete: {o.course.unmetCourses.map((c) => c.title).join(", ")}.
        </p>
      )}

      {o.roadmap.map((path) => (
        <section key={path.slug} aria-labelledby={`road-${path.slug}`} className="mt-10">
          <h2 id={`road-${path.slug}`} className="text-h3 font-medium">Roadmap: {path.title}</h2>
          {path.statusLabel && <p className="text-sm text-text-secondary">{path.statusLabel}</p>}
          {path.capstone && <p className="mt-2 text-sm">Path capstone: <Link href={`/learn/capstone/${path.capstone.slug}`} className="underline">{path.capstone.title}</Link></p>}
          {/* Vertical, mostly linear. This ordered list IS the accessible outline equivalent. */}
          <ol className="relative mt-4 space-y-4 border-l border-border pl-5">
            {path.nodes.map((n) => (
              <li key={n.slug} className="relative" aria-current={n.current ? "step" : undefined}>
                <span aria-hidden className={`absolute -left-[1.6rem] top-2 size-2.5 rounded-full ${n.current ? "bg-accent" : "bg-neutral-4"}`} />
                <div className="rounded-lg border border-border bg-surface-1 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{n.enrolled ? (n.current ? n.title : <Link href={`/learn/courses/${n.slug}`} className="underline">{n.title}</Link>) : n.title}</p>
                    <StateBadge state={n.state} />
                  </div>
                  <p className="mt-2 text-sm text-text-secondary">Outcome: {n.outcomes[0] ?? "see course"}{n.outcomes.length > 1 ? ` (+${n.outcomes.length - 1} more)` : ""}</p>
                  <p className="text-sm text-text-secondary">About {n.estimateMinutes} minutes (estimate){n.optional ? " · optional" : ""}{!n.enrolled ? " · no access yet" : ""}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section aria-labelledby="outline-h" className="mt-12">
        <h2 id="outline-h" className="text-h3 font-medium">Course outline</h2>
        {o.modules.map((m) => (
          <div key={m.slug} className="mt-6">
            <h3 className="text-lg font-medium">{m.title}</h3>
            <p className="text-sm text-text-secondary">{m.summary}</p>
            <ol className="mt-3 space-y-3">
              {m.lessons.map((l, i) => (
                <li key={l.slug} className="rounded-lg border border-border bg-surface-1 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      {l.state === "locked" ? (
                        <span>{i + 1}. {l.title}</span>
                      ) : (
                        <Link href={`/learn/courses/${o.course.slug}/${l.slug}`} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">{i + 1}. {l.title}</Link>
                      )}
                    </p>
                    <StateBadge state={l.state} />
                  </div>
                  <p className="mt-2 text-sm text-text-secondary">Outcome: {l.outcomes[0]}{l.outcomes.length > 1 ? ` (+${l.outcomes.length - 1} more)` : ""}</p>
                  <p className="text-sm text-text-secondary">About {l.estimatedMinutes} minutes (estimate){l.hasAssessment ? " · includes a short quiz" : ""}</p>
                  {l.state === "locked" && l.requires.length > 0 && (
                    <p className="mt-1 text-sm">Complete first: {l.requires.map((r) => r.title).join(", ")}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
    </main>
  );
}
