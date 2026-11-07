import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { systems } from "../content";
import { SectionHeader } from "./section-header";

/** "Systems we've built". Statuses are the portfolio's exact badges (docs/10-business/reference-work.md). */
export function Systems() {
  return (
    <Section id="work" variant="ruled" aria-labelledby="work-heading">
      <SectionHeader id="work-heading" index={systems.index} label={systems.label} title={systems.title} serif={systems.serif} body={systems.body} />
      <ul className="grid grid-cols-1 md:grid-cols-2">
        {systems.items.map((s, i) => (
          <Reveal
            as="li"
            key={s.slug}
            index={i}
            className="group relative flex flex-col border-b border-border/60 px-4 py-10 transition-colors hover:bg-white/[0.02] focus-within:bg-white/[0.02] sm:px-6 md:border-b-0 md:odd:border-r lg:px-10 lg:py-12"
          >
            <span aria-hidden className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-accent transition-transform duration-700 ease-brand group-hover:scale-x-100 group-focus-within:scale-x-100" />
            <Badge tone={s.statusTone === "accent" ? "accent" : "neutral"} className="self-start">
              {s.status}
            </Badge>
            <h3 className="mt-6 text-h3 font-medium text-balance">{s.name}</h3>
            <p className="mt-3 font-mono text-sm leading-relaxed text-accent text-pretty">{s.tagline}</p>
            <ul className="mt-6 space-y-2 text-base leading-relaxed text-text-secondary">
              {s.facts.map((f) => (
                <li key={f} className="flex gap-3">
                  <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="text-pretty">{f}</span>
                </li>
              ))}
            </ul>
            <Link
              href={`/work/${s.slug}`}
              className="mt-auto inline-flex min-h-11 items-center pt-8 font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {systems.readLabel}: {s.name} →
            </Link>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
