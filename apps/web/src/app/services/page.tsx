import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { engagementsSection } from "@/features/home/content";
import { EngagementList } from "@/features/home/components/engagements";
import { Problems } from "@/features/home/components/problems";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  path: "/services",
  title: "Services",
  description: "Software engineering and technical consulting from Frixel Labs, and the engagements you can start with.",
});

// Sources: docs/00-company/blueprint.md §3.1, §7.1, §7.2; product-strategy.md §5.
const consulting = [
  ["Architecture", ["System architecture", "Architecture reviews", "Technical due diligence", "Modernization planning", "Scalability assessments"]],
  ["Backend engineering", ["API architecture", "Database design", "Performance engineering", "Authentication and authorization", "Integrations"]],
  ["Cloud and infrastructure", ["Deployment architecture", "Containerization", "Infrastructure design", "Observability", "Reliability engineering"]],
  ["Security", ["Application security reviews", "Authentication architecture", "Infrastructure security", "Security improvement planning"]],
  ["AI", ["AI integration", "AI application architecture", "Workflow automation", "Evaluation strategy"]],
] as const;

export default function ServicesPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader
        eyebrow="Services"
        title="Software engineering and"
        serif="technical consulting."
        body="Frixel builds software for customers and for internal use, and provides engineering expertise to organizations that need technical capability without building an entire engineering organization internally."
      />
      <Section variant="ruled" aria-label="Software engineering">
        <Block title="Software engineering">
          <p>Practical, production-oriented software for real business and technical problems. Software quality includes correctness, reliability, security, maintainability, performance, usability, observability and documentation.</p>
          <BulletList
            label="Software engineering capabilities"
            items={["Custom software development", "Backend engineering", "API development", "Web applications", "System architecture", "Database engineering", "Cloud infrastructure", "Integrations", "Automation", "AI-enabled solutions"]}
          />
        </Block>
        <Block title="Technical consulting">
          <p>Consulting engagements are scoped around customer outcomes rather than technology for its own sake. Areas include:</p>
          <div className="grid gap-6 sm:grid-cols-2">
            {consulting.map(([name, items]) => (
              <div key={name}>
                <p className="font-medium text-text-primary">{name}</p>
                <BulletList items={items} label={`${name} services`} />
              </div>
            ))}
          </div>
        </Block>
      </Section>
      <Section variant="ruled" aria-label="Who it is for and how we deliver">
        <Block title="Who it's for">
          {/* Source: docs/00-company/product-strategy.md §10.1 (Organizations). */}
          <p>Organizations that may engage Frixel for:</p>
          <BulletList label="Who engages Frixel" items={["Software development", "Engineering consulting", "Architecture", "Cloud infrastructure", "AI solutions", "Technical audits", "Modernization"]} />
        </Block>
        <Block title="How we deliver">
          {/* Sources: docs/00-company/engineering-philosophy.md §3.1, §13, §14, §20. */}
          <ol className="space-y-4">
            {[
              ["Problem", "Technology selection follows problem understanding."],
              ["Architecture", "Significant decisions are recorded as ADRs."],
              ["Build", "Changes are implemented and reviewed."],
              ["Verify", "Testing is part of development, not an afterthought."],
              ["Ship", "Software is not finished when it merges. It is deployed, observed and maintained."],
            ].map(([t, b], i) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 font-mono text-xs text-accent">{`0${i + 1}`}</span>
                <span>
                  <span className="block font-medium text-text-primary">{t}</span>
                  <span className="block">{b}</span>
                </span>
              </li>
            ))}
          </ol>
        </Block>
      </Section>
      <Problems all />
      <Section variant="ruled" id="engagements" aria-labelledby="eng-heading">
        <div className="border-b border-border/60 px-4 py-14 sm:px-6 md:py-16 lg:px-10">
          <h2 id="eng-heading" className="text-h2 font-medium text-balance">
            Ways to <span className="font-serif font-normal italic">start.</span>
          </h2>
          <p className="mt-4 max-w-xl text-lead text-text-secondary text-pretty">{engagementsSection.body}</p>
        </div>
        <EngagementList />
        <p className="border-t border-border/60 px-4 py-6 text-base leading-relaxed text-text-secondary text-pretty sm:px-6 lg:px-10">{engagementsSection.note}</p>
      </Section>
    </main>
  );
}
