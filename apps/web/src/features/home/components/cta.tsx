import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/shared/motion/reveal";
import { SplitHeadline } from "@/components/shared/motion/split-headline";
import { siteConfig } from "@/config/site";
import { cta } from "../content";
import { Arrow } from "./arrow";
import { LightStream } from "./light-stream";

export function Cta() {
  return (
    <Section variant="ruled" aria-labelledby="cta-heading" className="relative isolate overflow-hidden">
      <LightStream className="absolute inset-0 -z-10 h-full w-full opacity-60 [transform:scaleX(-1)]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,#000_25%,transparent_75%)]" />
      <div className="px-4 py-20 text-center sm:px-6 md:py-32 lg:px-10 lg:py-40">
        <SplitHeadline
          as="h2"
          id="cta-heading"
          lines={cta.lines}
          delay={0}
          className="mx-auto max-w-3xl text-[length:clamp(2rem,1.3rem+3.6vw,4.5rem)] leading-none font-medium tracking-[-0.04em]"
        />
        <Reveal>
          <p className="mx-auto mt-6 max-w-md text-lead text-text-secondary text-pretty">{cta.body}</p>
          <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-text-secondary text-pretty">{cta.next}</p>
          <div className="mt-10 flex justify-center">
            <Button href={siteConfig.contactHref} size="lg" className="w-full sm:w-auto">
              {siteConfig.ctaLabel} <Arrow />
            </Button>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
