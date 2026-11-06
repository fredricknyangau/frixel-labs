import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { StateBadge } from "@/features/learn/state-badge";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LearnDashboard() {
  const data = unwrap(await apiGet<Dashboard>("/learn/dashboard"), "/learn") as Dashboard;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-12">
      <h1 className="text-h3 font-medium">Your learning</h1>

      {data.continue && (
        <section aria-labelledby="continue-h" className="mt-6 rounded-xl border border-accent/40 bg-surface-1 p-5 sm:p-6">
          <h2 id="continue-h" className="eyebrow">Continue where you left off</h2>
          <p className="mt-3 text-lg font-medium">{data.continue.title}</p>
          <p className="text-sm text-text-secondary">{data.continue.courseTitle}</p>
          <Button href={`/learn/courses/${data.continue.courseSlug}/${data.continue.lessonSlug}`} size="lg" className="mt-5 w-full sm:w-auto">Continue lesson</Button>
        </section>
      )}

      <section aria-labelledby="courses-h" className="mt-10">
        <h2 id="courses-h" className="text-h3 font-medium">Your courses</h2>
        {data.courses.length === 0 ? (
          <p className="mt-4 max-w-prose text-text-secondary">You do not have access to any course yet. Access is granted by the Academy team during the pilot.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {data.courses.map((c) => (
              <li key={c.slug} className="rounded-xl border border-border bg-surface-1 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-medium">
                    <Link href={`/learn/courses/${c.slug}`} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">{c.title}</Link>
                  </h3>
                  <StateBadge state={c.state} />
                </div>
                <p className="mt-2 text-sm text-text-secondary">{c.summary}</p>
                <p className="mt-4 text-sm">
                  <span className="font-mono">{c.progress.completed}/{c.progress.total}</span> lessons completed
                </p>
                <progress className="mt-2 h-2 w-full" value={c.progress.completed} max={Math.max(1, c.progress.total)} aria-label={`${c.title}: ${c.progress.completed} of ${c.progress.total} lessons completed`} />
                <div className="mt-3"><DraftBanner reviewStatus={c.reviewStatus} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
