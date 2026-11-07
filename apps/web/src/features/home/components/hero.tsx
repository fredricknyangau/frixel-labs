import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Glass } from "@/components/ui/glass";
import { Reveal } from "@/components/shared/motion/reveal";
import { SplitHeadline } from "@/components/shared/motion/split-headline";
import { siteConfig } from "@/config/site";
import { engagements, hero } from "../content";
import { Arrow } from "./arrow";
import { LightStream } from "./light-stream";
import { Parallax } from "./parallax";
import { PipelineHud } from "./pipeline-hud";

/**
 * Server component. Copy, headline and CTAs render in the initial HTML; the only
 * client code here is the parallax wrapper and the workflow HUD.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden border-b border-border/60">
      <Parallax distance={140} className="absolute inset-0 -z-10">
        <LightStream className="absolute -right-[10%] bottom-[-10%] h-[115%] w-[130%] md:w-[85%] lg:w-[75%]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_40%,#000_30%,transparent_70%)]" />
      </Parallax>

      <Container ruled>
        <div className="hero-min hero-pad grid items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-14 lg:px-10 lg:py-10">
          {/* Copy */}
          <div className="min-w-0 lg:col-span-6">
            <Reveal onPageLoad>
              <Badge>{hero.badge}</Badge>
            </Reveal>

            <SplitHeadline
              id="hero-heading"
              lines={hero.lines}
              className="hero-display hero-title mt-6 text-display font-medium sm:mt-8"
            />

            <Reveal onPageLoad delay={550}>
              <p className="hero-body mt-6 max-w-[34rem] text-lead text-text-secondary text-pretty">{hero.body}</p>
            </Reveal>

            <Reveal onPageLoad delay={700} className="hero-actions mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button href={engagements[0].href} size="lg" className="w-full max-sm:h-auto max-sm:min-h-12 max-sm:py-2 max-sm:whitespace-normal sm:w-auto">
                {hero.primary.label} <Arrow />
              </Button>
              <Button href={siteConfig.contactHref} variant="ghost" size="lg" className="w-full sm:w-auto">
                {siteConfig.ctaLabel}
              </Button>
            </Reveal>
          </div>

          {/* Illustrative HUD */}
          <Reveal onPageLoad delay={350} className="min-w-0 lg:col-span-6">
            <Parallax distance={-50}>
              <PipelineHud />
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Practices shown in the example">
                {hero.chips.map((chip) => (
                  <li key={chip}>
                    <Glass className="rounded-xl px-3 py-2 font-mono text-xs text-text-secondary">{chip}</Glass>
                  </li>
                ))}
              </ul>
            </Parallax>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
