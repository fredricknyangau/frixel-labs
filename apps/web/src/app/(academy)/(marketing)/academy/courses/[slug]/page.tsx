import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { academyHref } from "@/config/hosts";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { apiGet } from "@/lib/api";
import { academyMetadata } from "@/lib/metadata";
import { Syllabus, type SyllabusModule } from "@/features/academy-site/syllabus";
import { routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

type Course = {
  slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; statusLabel: string | null;
  reviewStatus: string; owner: string; reviewer: string | null;
  capstoneSupports: { key: string; title: string }[];
  prerequisites: { courses: { slug: string; title: string }[]; knowledge: string[] };
  syllabus: SyllabusModule[];
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await apiGet<Course>(`/catalogue/courses/${encodeURIComponent(slug)}`);
  return academyMetadata({ path: `/courses/${slug}`, title: res.ok ? res.data.title : "Course", description: res.ok ? res.data.summary : "A Frixel Academy course." });
}

/** Course page: outcome first, then starting point, syllabus, capstone competencies; one call to action. */
export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const res = await apiGet<Course>(`/catalogue/courses/${encodeURIComponent(slug)}`);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <PageHeader eyebrow="Frixel Academy" title="This course is temporarily unavailable." body="The catalogue could not be loaded. Please try again shortly." />
      </main>
    );
  }
  const c = res.data;
  const prereq = [...c.prerequisites.courses.map((x) => `Course: ${x.title}`), ...c.prerequisites.knowledge];
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Course" title={c.title} body={c.summary}>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {c.statusLabel && <Badge>{c.statusLabel}</Badge>}
          {c.reviewStatus !== "approved" && <Badge>Draft, under review</Badge>}
        </div>
      </PageHeader>
      <Section variant="ruled" aria-label="Course details">
        <Block title="What you will be able to do"><BulletList label="Course outcomes" items={c.outcomes} /></Block>
        <Block title="Where you start">
          {prereq.length > 0 ? <BulletList label="Prerequisites" items={prereq} /> : <p>No prerequisites are declared.</p>}
        </Block>
        <Block title="Syllabus">
          <p className="text-sm">About {c.estimateMinutes} minutes in total. All times are estimates.</p>
          <Syllabus modules={c.syllabus} />
        </Block>
        {c.capstoneSupports.length > 0 && (
          <Block title="Capstone competencies this course supports">
            <BulletList label="Capstone competencies" items={c.capstoneSupports.map((s) => s.title)} />
            <p className="text-sm">The capstone runs alongside the lessons. It never blocks conceptual learning.</p>
          </Block>
        )}
        <Block title="Access">
          <p>Lessons are for invited learners during the pilot.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Button href={academyHref(`/request-access?course=${encodeURIComponent(c.slug)}`)} size="lg">Request access to this course</Button>
            <Link href={signedIn ? routes.learnHref() : academyHref("/login")} className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4">{signedIn ? "Continue learning" : "Already invited? Sign in"}</Link>
          </div>
          <p className="text-sm">Owner: {c.owner}. Reviewer: {c.reviewer ?? "pending"}.</p>
        </Block>
      </Section>
    </main>
  );
}
