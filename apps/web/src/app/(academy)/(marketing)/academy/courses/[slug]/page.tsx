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

export const dynamic = "force-dynamic";

type Course = {
  slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; statusLabel: string | null;
  reviewStatus: string; owner: string; reviewer: string | null;
  prerequisites: { courses: { slug: string; title: string }[]; knowledge: string[] };
  syllabus: { slug: string; title: string; summary: string; lessons: { slug: string; title: string; estimatedMinutes: number; outcomes: string[] }[] }[];
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return academyMetadata({ path: `/courses/${slug}`, title: "Academy course", description: "A proposed Frixel Academy course." });
}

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
        <Block title="What you will learn"><BulletList label="Course outcomes" items={c.outcomes} /></Block>
        {prereq.length > 0 && <Block title="Before you start"><BulletList label="Prerequisites" items={prereq} /></Block>}
        <Block title="Syllabus">
          <p className="text-sm">About {c.estimateMinutes} minutes in total. Estimates only.</p>
          {c.syllabus.map((m) => (
            <section key={m.slug} aria-label={m.title} className="space-y-2">
              <h3 className="font-medium text-text-primary">{m.title}</h3>
              <p>{m.summary}</p>
              <ol className="list-decimal space-y-1 pl-6">
                {m.lessons.map((l) => (
                  <li key={l.slug}>{l.title} <span className="text-sm">({l.estimatedMinutes} min)</span></li>
                ))}
              </ol>
            </section>
          ))}
        </Block>
        <Block title="Access">
          <p>This course is part of a pilot. Lesson content is available to invited learners after signing in.</p>
          <div className="flex flex-wrap gap-3">
            {signedIn ? <Button href={academyHref("/learn")} size="lg">Continue learning</Button> : <Button href={academyHref("/login")} size="lg">Sign in</Button>}
            <Button href={academyHref(`/request-access?course=${encodeURIComponent(c.slug)}`)} size="lg" variant="secondary">Request access</Button>
          </div>
          <p className="text-sm">Owner: {c.owner}. Reviewer: {c.reviewer ?? "pending"}. <Link href={academyHref("/")} className="underline">Back to Academy</Link></p>
        </Block>
      </Section>
    </main>
  );
}
