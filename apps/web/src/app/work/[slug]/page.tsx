import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Block, PageHeader } from "@/components/shared/page-header";
import { FlowDiagram } from "@/components/shared/flow-diagram";
import { Arrow } from "@/features/home/components/arrow";
import { caseStudies, caseStudyBySlug } from "@/features/work/content";
import { pageMetadata } from "@/lib/metadata";

export function generateStaticParams() {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = caseStudyBySlug(slug);
  if (!c) return {};
  return pageMetadata({ path: `/work/${c.slug}`, title: `${c.name}: case study`, description: c.description });
}

const linkClass =
  "inline-flex min-h-11 items-center font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

// Structure follows the founder portfolio's case studies: problem, solution, architecture,
// key decisions with trade-offs, outcomes. Wording: docs/10-business/reference-work.md.
export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = caseStudyBySlug(slug);
  if (!c) notFound();

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Case study" title={c.name} serif="" body={c.tagline}>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Badge tone={c.statusTone}>{c.status}</Badge>
          <span className="font-mono text-xs text-text-secondary">{c.deployment}</span>
        </div>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-text-secondary text-pretty">
          Built by Frixel&rsquo;s founder as Frixel engineering work.{" "}
          {c.slug === "frixel-connect" ? "It is not a product offered for sale." : "It is not client work."}
        </p>
      </PageHeader>

      <Section variant="ruled" aria-label={`${c.name} case study`}>
        <Block title="Problem">
          <p>{c.problem}</p>
        </Block>
        <Block title="Solution">
          <p>{c.solution}</p>
        </Block>
        <Block title="Architecture">
          {c.architecture.intro.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <FlowDiagram lanes={c.architecture.lanes} caption={c.architecture.caption} label={`${c.name} architecture diagram`} />
        </Block>
        <Block title="Key decisions and trade-offs">
          <ol className="space-y-8">
            {c.decisions.map((d, i) => (
              <li key={d.decision}>
                <p className="font-mono text-xs text-accent">{`0${i + 1}`}</p>
                <h3 className="mt-1 text-lg font-medium tracking-[-0.02em] text-text-primary text-balance">{d.decision}</h3>
                <p className="mt-2">{d.why}</p>
              </li>
            ))}
          </ol>
        </Block>
        <Block title="Outcomes">
          <p className="font-medium text-text-primary">{c.outcomes.result}</p>
          <p className="eyebrow pt-2">{c.outcomes.verifiedLabel}</p>
          <ul className="space-y-3">
            {c.outcomes.verified.map((v) => (
              <li key={v} className="flex gap-3">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                <span>{v}</span>
              </li>
            ))}
          </ul>
          <p className="pt-2">{c.outcomes.scope}</p>
          <ul aria-label="Stack" className="flex flex-wrap gap-2 pt-2">
            {c.stack.map((t) => (
              <li key={t} className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-text-secondary">
                {t}
              </li>
            ))}
          </ul>
          {c.links.length > 0 && (
            <ul aria-label="Links" className="flex flex-wrap gap-x-6 pt-2">
              {c.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer noopener" className={linkClass}>
                    {l.label} (opens in a new tab) ↗
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </Section>

      <Section variant="ruled" aria-labelledby="work-cta">
        <div className="px-4 py-14 sm:px-6 md:py-20 lg:px-10">
          <h2 id="work-cta" className="text-h2 font-medium text-balance">
            Have a similar <span className="font-serif font-normal italic">problem?</span>
          </h2>
          <p className="mt-4 max-w-xl text-lead text-text-secondary text-pretty">Tell us what you are building and where it stands. A short message is enough to start.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button href="/contact?engagement=build" size="lg" className="w-full sm:w-auto">
              Discuss a build engagement <Arrow />
            </Button>
            <Link href="/#work" className={linkClass}>
              ← All systems we&rsquo;ve built
            </Link>
          </div>
        </div>
      </Section>
    </main>
  );
}
