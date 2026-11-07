import { Section } from "@/components/ui/section";
import { faq } from "../content";
import { SectionHeader } from "./section-header";

/** Native <details>/<summary>: keyboard and screen-reader support without client JavaScript. */
export function Faq() {
  return (
    <Section id="faq" variant="ruled" aria-labelledby="faq-heading">
      <SectionHeader id="faq-heading" index={faq.index} label={faq.label} title={faq.title} serif={faq.serif} />
      <div>
        {faq.items.map((item) => (
          <details key={item.q} className="group border-b border-border/60 last:border-b-0">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-lg font-medium tracking-[-0.02em] text-text-primary marker:hidden hover:bg-white/[0.02] focus-visible:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset sm:px-6 lg:px-10 [&::-webkit-details-marker]:hidden">
              <span className="text-balance">{item.q}</span>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-border font-mono text-sm text-text-secondary transition-transform duration-200 group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="max-w-3xl px-4 pb-6 text-base leading-relaxed text-text-secondary text-pretty sm:px-6 lg:px-10">{item.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
