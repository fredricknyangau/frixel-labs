import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { academyHref } from "@/config/hosts";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { academy } from "@/features/home/content";
import { Arrow } from "@/features/home/components/arrow";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { academyMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic"; // lists the live catalogue

type PathList = { items: { slug: string; title: string; summary: string; statusLabel: string | null; courseCount: number }[] };

export const metadata = academyMetadata({
  path: "/",
  title: "Frixel Academy",
  description: "Frixel Academy: a proposed, practical engineering learning environment, currently in development.",
});

// Sources: docs/04-product/academy/README.md, 00-product-brief.md, 01-curriculum-and-roadmaps.md,
// 08-feasibility-and-research.md, 09-engineering-capstone-framework.md.
export default async function AcademyPage() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const catalogue = await apiGet<PathList>("/catalogue/paths?limit=10");
  const livePaths = catalogue.ok ? catalogue.data.items : [];
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader
        eyebrow="Frixel Academy"
        title="Learn how to think,"
        serif="build, debug, and engineer."
        body="A practical engineering learning environment focused on developing independent engineering competence, for self-taught and early-career developers. Frixel Academy is in development, and what follows is a proposal, not a published product."
      >
        <div className="mt-8"><Badge>{academy.status}</Badge></div>
      </PageHeader>
      <Section variant="ruled" aria-label="Academy details">
        <Block title="The aim">
          <p>The intended learner outcome is not simply course completion. Learners should understand technical concepts, practise and retrieve knowledge, solve unfamiliar problems, use real engineering tools, and demonstrate their capability by shipping a product through an appropriate software-delivery process.</p>
        </Block>
        <Block id="how-it-works" title="How learning is proposed to work">
          <p>The proposed learning loop:</p>
          <p className="font-mono text-sm text-text-primary">Goal → Plan → Understand → Retrieve → Practise → Build → Explain → Reflect → Review</p>
          <p>The proposed software-delivery loop, which is connected to but distinct from it:</p>
          <p className="font-mono text-sm text-text-primary">Discover → Specify → Design → Build → Verify → Deploy → Operate → Improve</p>
          <p>Content is organised as learning paths, made of courses, modules and lessons. Every complete software-engineering path is planned to end in a capstone project that the learner ships and defends.</p>
        </Block>
        <Block id="paths" title="Proposed learning paths">
          <ul aria-label="Proposed learning paths" className="space-y-4">
            {academy.paths.map((p) => (
              <li key={p.name} className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-text-primary text-balance">{p.name}</p>
                  {p.detail && <p>{p.detail}</p>}
                </div>
                <Badge className="shrink-0">{p.state}</Badge>
              </li>
            ))}
          </ul>
          <p>The PostgreSQL pilot is a proposal, not a locked curriculum commitment. Demand, learner prerequisites and authoring capacity are to be validated before anything is published.</p>
        </Block>
        {livePaths.length > 0 && (
          <Block title="Paths you can read about now">
            <ul aria-label="Catalogue paths" className="space-y-4">
              {livePaths.map((p) => (
                <li key={p.slug} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Link href={academyHref(`/paths/${p.slug}`)} className="font-medium text-text-primary underline-offset-4 hover:underline">{p.title}</Link>
                    <p>{p.summary}</p>
                  </div>
                  {p.statusLabel && <Badge className="shrink-0">{p.statusLabel}</Badge>}
                </li>
              ))}
            </ul>
            <p>Access to lessons is by invitation during the pilot. <Link href={academyHref("/login")} className="underline">Sign in</Link>.</p>
          </Block>
        )}
        <Block id="capstone" title="The capstone principle">
          <p>Every complete software-engineering path is planned to end in a capstone: a product the learner takes through an iterative software-delivery process, ships, and defends by explaining and modifying their own work. A repository, a tutorial clone or a quiz score alone is not treated as evidence of competence.</p>
          <p>Capstone completion does not guarantee employment, commercial success or production readiness. The pilot capstone is reviewed by hand by the Academy team.</p>
        </Block>
        <Block title="What we are not claiming">
          <BulletList
            label="Claims we do not make"
            items={[
              "That roadmaps, projects, mentorship, quizzes or AI assistance are unique to Frixel.",
              "That the Academy already delivers all of its intended outcomes.",
              "That learning improves because of engagement or completion numbers alone.",
            ]}
          />
        </Block>
        <div id="register-interest" className="scroll-mt-24 px-4 py-10 sm:px-6 md:py-14 lg:px-10">
          <h2 className="text-h3 font-medium text-balance">{academy.interest.title}</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-text-secondary text-pretty">{academy.interest.body}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button href={academyHref("/request-access?course=relational-foundations")} size="lg" className="w-full !h-auto min-h-12 !whitespace-normal py-3 text-center sm:w-auto">
              {academy.interest.cta} <Arrow />
            </Button>
            {signedIn ? (
              <Button href={academyHref("/learn")} size="lg" variant="secondary" className="w-full sm:w-auto">Continue learning</Button>
            ) : (
              <Button href={academyHref("/login")} size="lg" variant="secondary" className="w-full sm:w-auto">Sign in</Button>
            )}
          </div>
        </div>
      </Section>
    </main>
  );
}
