import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { apiGet } from "@/lib/api";
import { academyHref } from "@/config/hosts";
import { academyMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic"; // reads the live catalogue

type PathDetail = {
  slug: string; title: string; summary: string; outcome: string; statusLabel: string | null; owner: string;
  courses: { slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; lessonCount: number; optional: boolean; position: number }[];
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return academyMetadata({ path: `/paths/${slug}`, title: "Academy path", description: "A proposed Frixel Academy learning path." });
}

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
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Learning path" title={p.title} body={p.summary}>
        {p.statusLabel && <div className="mt-8"><Badge>{p.statusLabel}</Badge></div>}
      </PageHeader>
      <Section variant="ruled" aria-label="Path details">
        <Block title="Intended outcome"><p>{p.outcome}</p></Block>
        <Block title="Courses in this path">
          <ol aria-label="Courses" className="space-y-6">
            {p.courses.map((c) => (
              <li key={c.slug}>
                <Link href={academyHref(`/courses/${c.slug}`)} className="font-medium text-text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">
                  {c.position}. {c.title}
                </Link>
                {c.optional && <span className="ml-2 text-sm">(optional)</span>}
                <p>{c.summary}</p>
                <p className="text-sm">{c.lessonCount} lessons · about {c.estimateMinutes} minutes (an estimate)</p>
              </li>
            ))}
          </ol>
        </Block>
        <Block title="Status">
          <BulletList label="Status notes" items={[
            `Owner: ${p.owner}.`,
            "Content is a draft under review; it has not been technically reviewed yet.",
            "Access is by invitation during the pilot.",
          ]} />
        </Block>
      </Section>
    </main>
  );
}
