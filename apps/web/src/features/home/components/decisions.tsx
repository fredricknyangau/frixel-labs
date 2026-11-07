import Link from "next/link";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { decisions } from "../content";
import { SectionHeader } from "./section-header";

/** The three decisions shown on the homepage: modular monolith, PostgreSQL, and when to extract services. */
const HOME_PICKS: readonly string[] = ["0002", "0005", "0009"];

/**
 * ADRs in problem -> why the obvious approach fails -> decision form, in the ADRs' own words
 * (docs/02-adr). The homepage shows the first few; /company passes `all`.
 */
export function Decisions({ all = false, headingId = "decisions-heading" }: { all?: boolean; headingId?: string }) {
  const items = all ? decisions.items : decisions.items.filter((a) => HOME_PICKS.includes(a.number));
  return (
    <Section id="decisions" variant="ruled" aria-labelledby={headingId}>
      <SectionHeader id={headingId} index={decisions.index} label={decisions.label} title={decisions.title} serif={decisions.serif} body={decisions.body} />
      <ol>
        {items.map((a, i) => (
          <Reveal as="li" key={a.number} index={i % 3} className="border-b border-border/60 px-4 py-8 sm:px-6 md:py-10 lg:px-10">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-h3 font-medium text-balance">
                <span className="mr-3 font-mono text-xs text-accent">{a.number}</span>
                {a.title}
              </h3>
              <span className="shrink-0 font-mono text-xs text-text-secondary">
                <span className="sr-only">{decisions.statusLabel}: </span>
                {a.status}
              </span>
            </div>
            <dl className="mt-6 grid gap-6 text-base leading-relaxed md:grid-cols-3">
              <div>
                <dt className="eyebrow">{decisions.problemLabel}</dt>
                <dd className="mt-2 text-text-secondary text-pretty">{a.problem}</dd>
              </div>
              <div>
                <dt className="eyebrow">{decisions.failsLabel}</dt>
                <dd className="mt-2 text-text-secondary text-pretty">{a.fails}</dd>
              </div>
              <div>
                <dt className="eyebrow text-accent">{decisions.decisionLabel}</dt>
                <dd className="mt-2 text-text-primary text-pretty">{a.decision}</dd>
              </div>
            </dl>
          </Reveal>
        ))}
      </ol>
      {!all && (
        <div className="px-4 py-6 sm:px-6 lg:px-10">
          <Link
            href="/company#decisions"
            className="inline-flex min-h-11 items-center font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {decisions.moreLabel} →
          </Link>
        </div>
      )}
    </Section>
  );
}
