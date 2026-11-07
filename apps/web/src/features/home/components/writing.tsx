import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { founder, writing } from "../content";
import { SectionHeader } from "./section-header";

/** Writing strip plus a one-line founder note. Articles are attributed to the founder. */
export function Writing() {
  return (
    <Section id="writing" variant="ruled" aria-labelledby="writing-heading">
      <SectionHeader id="writing-heading" index={writing.index} label={writing.label} title={writing.title} serif={writing.serif} body={writing.body} />
      <ul className="grid grid-cols-1 md:grid-cols-2">
        {writing.items.map((w, i) => (
          <Reveal as="li" key={w.url} index={i} className="flex flex-col border-b border-border/60 px-4 py-8 sm:px-6 md:odd:border-r lg:px-10 lg:py-10">
            <p className="eyebrow">
              {w.source} · <time dateTime={w.date}>{w.date}</time>
            </p>
            <h3 className="mt-3 text-h3 font-medium text-balance">{w.title}</h3>
            <p className="mt-3 text-base leading-relaxed text-text-secondary text-pretty">{w.description}</p>
            <a
              href={w.url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-auto inline-flex min-h-11 items-center pt-5 font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {writing.readLabel}: {w.title} (opens in a new tab) →
            </a>
          </Reveal>
        ))}
      </ul>
      <p className="px-4 py-6 text-base leading-relaxed text-text-secondary text-pretty sm:px-6 lg:px-10">{founder.homeLine}</p>
    </Section>
  );
}
