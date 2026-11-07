import Link from "next/link";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { engagements, problems } from "../content";
import { SectionHeader } from "./section-header";

/** Symptom -> fix cards. The homepage shows a three-card teaser; /services shows all six. */
export function Problems({ all = false }: { all?: boolean }) {
  const items = all ? problems.items : problems.items.slice(0, 3);
  return (
    <Section id="problems" variant="ruled" aria-labelledby="problems-heading">
      <SectionHeader id="problems-heading" index={problems.index} label={problems.label} title={problems.title} serif={problems.serif} body={problems.body} />
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {items.map((p, i) => {
          const e = engagements.find((x) => x.id === p.engagement)!;
          return (
            <Reveal
              as="li"
              key={p.title}
              index={i % 3}
              className="flex flex-col border-b border-border/60 px-4 py-8 sm:px-6 md:odd:border-r lg:border-r lg:px-8 lg:py-10 lg:[&:nth-child(3n)]:border-r-0"
            >
              <p className="eyebrow">{p.label}</p>
              <h3 className="mt-3 text-h3 font-medium text-balance">{p.title}</h3>
              <p className="eyebrow mt-6">{problems.symptomLabel}</p>
              <p className="mt-2 text-base leading-relaxed text-text-secondary text-pretty">{p.symptom}</p>
              <p className="eyebrow mt-5 text-accent">{problems.fixLabel}</p>
              <p className="mt-2 text-base leading-relaxed text-text-primary text-pretty">{p.fix}</p>
              <Link
                href={`/contact?engagement=${e.id}`}
                className="mt-auto inline-flex min-h-11 items-center pt-6 font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {e.title} →
              </Link>
            </Reveal>
          );
        })}
      </ul>
      {!all && (
        <div className="px-4 py-6 sm:px-6 lg:px-10">
          <Link
            href="/services#problems"
            className="inline-flex min-h-11 items-center font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            See all six →
          </Link>
        </div>
      )}
    </Section>
  );
}
