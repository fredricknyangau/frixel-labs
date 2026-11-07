import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { loop } from "../content";

/** The company loop (blueprint §4): what makes Frixel different. */
export function Loop() {
  return (
    <Section id="loop" variant="ruled" aria-labelledby="loop-heading">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Heading column; sticky only when the layout is two-column */}
        <div className="border-b border-border/60 px-4 py-14 sm:px-6 md:py-20 lg:col-span-5 lg:border-b-0 lg:border-r lg:px-10 lg:py-24">
          <div className="lg:sticky lg:top-28">
            <p className="eyebrow">
              <span className="text-accent">{loop.index}</span> · {loop.label}
            </p>
            <Reveal>
              <h2 id="loop-heading" className="mt-6 text-h2 font-medium text-balance">
                <span className="block">{loop.title}</span>
                <span className="block font-serif font-normal italic tracking-[-0.01em]">{loop.serif}</span>
              </h2>
              <p className="mt-6 max-w-sm text-lead text-text-secondary text-pretty">{loop.body}</p>
            </Reveal>
          </div>
        </div>

        <ol className="lg:col-span-7">
          {loop.steps.map((s) => (
            <li key={s.step} className="border-b border-border/60 last:border-b-0">
              <Reveal className="px-4 py-8 sm:px-6 md:py-10 lg:px-10 lg:py-12">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs text-accent">{s.step}</span>
                  <h3 className="text-h3 font-medium text-balance">{s.title}</h3>
                </div>
                <p className="mt-3 max-w-lg text-base leading-relaxed text-text-secondary text-pretty sm:pl-9">{s.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
