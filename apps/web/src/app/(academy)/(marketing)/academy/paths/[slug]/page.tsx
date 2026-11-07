import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { apiGet } from "@/lib/api";
import { academyHref } from "@/config/hosts";
import { academyMetadata } from "@/lib/metadata";
import { Syllabus, type SyllabusModule } from "@/features/academy-site/syllabus";

export const dynamic = "force-dynamic"; // reads the live catalogue

type PathDetail = {
  slug: string; title: string; summary: string; outcome: string; statusLabel: string | null; owner: string;
  startingPoint: string[]; capstoneCompetencies: { key: string; title: string }[]; capstone: { title: string; brief: string; level: string } | null;
  courses: { slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; lessonCount: number; optional: boolean; position: number }[];
};
type Course = { syllabus: SyllabusModule[] };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await apiGet<PathDetail>(`/catalogue/paths/${encodeURIComponent(slug)}`);
  return academyMetadata({ path: `/paths/${slug}`, title: res.ok ? res.data.title : "Learning path", description: res.ok ? res.data.summary : "A Frixel Academy learning path." });
}

/** Path page: outcome first, then starting point, syllabus, capstone competencies; one call to action. */
export default async function PathPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await apiGet<PathDetail>(`/catalogue/paths/${encodeURIComponent(slug)}`);
  if (!res.ok && res.status === 404) notFound();
  if (!res.ok) {
    return (
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <PageHeader eyebrow="Frixel Academy" title="This path is temporarily unavailable." body="The catalogue could not be loaded. Please try again shortly." />
      </main>
    );
  }
  const p = res.data;
  const first = p.courses[0];
  const syllabi = await Promise.all(p.courses.map((c) => apiGet<Course>(`/catalogue/courses/${encodeURIComponent(c.slug)}`)));
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Learning path" title={p.title} body={p.outcome}>
        {p.statusLabel && <div className="mt-8"><Badge>{p.statusLabel}</Badge></div>}
      </PageHeader>
      <Section variant="ruled" aria-label="Path details">
        <Block title="Where you start">
          {p.startingPoint.length > 0 ? <BulletList label="Starting point and prerequisites" items={p.startingPoint} /> : <p>No prerequisites are declared.</p>}
        </Block>
        <Block title="Syllabus">
          {p.courses.map((c, i) => {
            const s = syllabi[i];
            return (
              <div key={c.slug} className="space-y-3">
                <h3 className="text-lg font-medium text-text-primary"><Link href={academyHref(`/courses/${c.slug}`)} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">{c.position}. {c.title}</Link>{c.optional && <span className="ml-2 text-sm font-normal">(optional)</span>}</h3>
                <p className="text-sm">{c.lessonCount} lessons · about {c.estimateMinutes} minutes (an estimate). {c.summary}</p>
                {s?.ok && <Syllabus modules={s.data.syllabus} />}
              </div>
            );
          })}
        </Block>
        <Block title="Capstone competencies">
          {p.capstone && <p><span className="font-medium text-text-primary">{p.capstone.title}.</span> {p.capstone.brief}</p>}
          {p.capstoneCompetencies.length > 0 && <><p className="text-sm">This path&apos;s courses support these stages of the capstone:</p><BulletList label="Capstone competencies" items={p.capstoneCompetencies.map((s) => s.title)} /></>}
          <p className="text-sm">Capstone completion does not guarantee employment, commercial success, or production readiness.</p>
        </Block>
        <Block title="Access">
          <p>Access is by invitation during the pilot.</p>
          {first && <div><Button href={academyHref(`/request-access?course=${encodeURIComponent(first.slug)}`)} size="lg">Request access to this course</Button></div>}
          <p className="text-sm">Owner: {p.owner}. Content is a draft under review.</p>
        </Block>
      </Section>
    </main>
  );
}
