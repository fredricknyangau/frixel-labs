import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { academyHref } from "@/config/hosts";
import { academy } from "../content";
import { Arrow } from "./arrow";

export function Academy() {
  return (
    <Section id="academy" variant="ruled" aria-labelledby="academy-heading">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="border-b border-border/60 px-4 py-14 sm:px-6 md:py-20 lg:col-span-6 lg:border-b-0 lg:border-r lg:px-10 lg:py-24">
          <p className="eyebrow">
            <span className="text-accent">{academy.index}</span> · {academy.label}
          </p>
          <Reveal>
            <h2 id="academy-heading" className="mt-6 text-h2 font-medium text-balance">
              <span className="block">{academy.lines[0].text}</span>
              <span className="block font-serif font-normal italic tracking-[-0.01em]">{academy.lines[1].text}</span>
            </h2>
            <p className="mt-6 max-w-md text-lead text-text-secondary text-pretty">{academy.body}</p>
            <div className="mt-8">
              <Badge>{academy.status}</Badge>
            </div>
          </Reveal>
        </div>

        <div className="lg:col-span-6">
          <p className="eyebrow border-b border-border/60 px-4 py-4 sm:px-6 lg:px-10">{academy.pathsLabel}</p>
          <ul>
            {academy.paths.map((p, i) => (
              <Reveal
                as="li"
                key={p.name}
                index={i}
                className="flex items-start justify-between gap-4 border-b border-border/60 px-4 py-6 transition-colors hover:bg-white/[0.02] focus-within:bg-white/[0.02] sm:px-6 lg:px-10"
              >
                <div className="min-w-0">
                  <p className="text-lg font-medium tracking-[-0.02em] text-balance">{p.name}</p>
                  {p.detail && <p className="mt-1.5 text-base leading-relaxed text-text-secondary text-pretty">{p.detail}</p>}
                </div>
                <Badge className="shrink-0">{p.state}</Badge>
              </Reveal>
            ))}
          </ul>
          <p className="px-4 py-6 text-base leading-relaxed text-text-secondary text-pretty sm:px-6 lg:px-10">{academy.note}</p>
          <div id="register-interest" className="scroll-mt-24 border-t border-border/60 px-4 py-8 sm:px-6 lg:px-10">
            <h3 className="text-h3 font-medium text-balance">{academy.interest.title}</h3>
            <p className="mt-3 max-w-md text-base leading-relaxed text-text-secondary text-pretty">{academy.interest.body}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button href={academyHref("/")} className="w-full sm:w-auto">
                {academy.interest.explore} <Arrow />
              </Button>
              <Button href={academyHref("/request-access?course=build-with-ai-ship-it-properly")} variant="secondary" className="w-full !h-auto min-h-11 !whitespace-normal py-2 text-center sm:w-auto">
                {academy.interest.cta}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
