import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { engagements, engagementsSection as sec } from "../content";
import { Arrow } from "./arrow";
import { SectionHeader } from "./section-header";

/** The three named engagements, shared by the homepage and /contact. Server component. */
export function EngagementList() {
  return (
    <ul className="grid grid-cols-1 lg:grid-cols-3">
      {engagements.map((e, i) => (
        <Reveal
          as="li"
          key={e.id}
          index={i}
          id={e.id}
          className="flex flex-col border-b border-border/60 px-4 py-10 last:border-b-0 sm:px-6 lg:border-b-0 lg:border-r lg:px-8 lg:py-12 lg:last:border-r-0"
        >
          <Badge className="self-start">{`0${i + 1}`}</Badge>
          <h3 className="mt-6 text-h3 font-medium">{e.title}</h3>

          <p className="eyebrow mt-6">{sec.forLabel}</p>
          <p className="mt-2 text-base leading-relaxed text-text-secondary text-pretty">{e.for}</p>

          <p className="eyebrow mt-6">{sec.coversLabel}</p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label={`${e.title}: what it covers`}>
            {e.covers.map((c) => (
              <li key={c} className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-text-secondary">
                {c}
              </li>
            ))}
          </ul>

          <p className="eyebrow mt-6">{sec.getLabel}</p>
          <ul className="mt-2 space-y-2 text-base leading-relaxed text-text-secondary">
            {e.gets.map((g) => (
              <li key={g} className="flex gap-3">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                <span className="text-pretty">{g}</span>
              </li>
            ))}
          </ul>

          <p className="eyebrow mt-6">{sec.nextLabel}</p>
          <ol className="mt-2 space-y-3">
            {e.next.map((n, k) => (
              <li key={n.title} className="flex gap-3">
                <span className="mt-0.5 font-mono text-xs text-accent">{`0${k + 1}`}</span>
                <span>
                  <span className="block text-base font-medium text-text-primary">{n.title}</span>
                  <span className="block text-base leading-relaxed text-text-secondary text-pretty">{n.body}</span>
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-auto pt-8">
            <Button href={e.href} className="w-full sm:w-auto">
              {e.cta} <Arrow />
            </Button>
          </div>
        </Reveal>
      ))}
    </ul>
  );
}

export function Engagements() {
  return (
    <Section id="engagements" variant="ruled" aria-labelledby="engagements-heading">
      <SectionHeader id="engagements-heading" index={sec.index} label={sec.label} title={sec.title} serif={sec.serif} body={sec.body} />
      <EngagementList />
      <p className="border-t border-border/60 px-4 py-6 text-base leading-relaxed text-text-secondary text-pretty sm:px-6 lg:px-10">{sec.note}</p>
    </Section>
  );
}
