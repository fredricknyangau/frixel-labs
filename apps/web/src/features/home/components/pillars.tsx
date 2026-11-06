import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { pillars } from "../content";
import { SectionHeader } from "./section-header";

export function Pillars() {
  return (
    <Section id="services" variant="ruled" aria-labelledby="services-heading">
      <SectionHeader
        id="services-heading"
        index={pillars.index}
        label={pillars.label}
        title={pillars.title}
        serif={pillars.serif}
        body={pillars.body}
      />
      <ul className="grid grid-cols-1 lg:grid-cols-3">
        {pillars.items.map((p, i) => (
          <Reveal
            as="li"
            key={p.index}
            index={i}
            className="group relative border-b border-border/60 px-4 py-10 transition-colors duration-500 last:border-b-0 hover:bg-white/[0.02] focus-within:bg-white/[0.02] sm:px-6 lg:border-b-0 lg:border-r lg:px-10 lg:py-14 lg:last:border-r-0"
          >
            <span aria-hidden className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-accent transition-transform duration-700 ease-brand group-hover:scale-x-100 group-focus-within:scale-x-100" />
            <p className="font-mono text-xs text-text-secondary">{p.index}</p>
            <h3 className="mt-8 text-h3 font-medium lg:mt-10">{p.title}</h3>
            {p.status && <Badge className="mt-3">{p.status}</Badge>}
            <p className="mt-4 text-base leading-relaxed text-text-secondary text-pretty">{p.body}</p>
            <ul className="mt-8 flex flex-wrap gap-2" aria-label={`${p.title} areas`}>
              {p.tags.map((t) => (
                <li key={t} className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-text-secondary">
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
