import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { HeroCode } from "@/components/home/hero-code";

const principles = [
  { title: "Schema first", body: "The data model and its constraints come before framework choices." },
  { title: "Designed for failure", body: "Retries, idempotency, and recovery are part of the design, not patches." },
  { title: "Modular by default", body: "Clear boundaries inside one deployable system before any distribution." },
  { title: "Observable", body: "Logs, metrics, and health checks ship with the feature." },
] as const;

const services = [
  {
    title: "Backend engineering",
    description: "Server-side systems, APIs, and data layers designed to run in production.",
    capabilities: ["FastAPI", "PostgreSQL", "REST APIs", "Auth"],
  },
  {
    title: "Custom software",
    description: "End-to-end applications built around specific operational and technical requirements.",
    capabilities: ["Web applications", "Integrations", "Automation"],
  },
  {
    title: "AI solutions",
    description: "Machine learning and LLM capabilities integrated into existing workflows.",
    capabilities: ["LLM integration", "Data pipelines", "Evaluation"],
  },
  {
    title: "Technical consulting",
    description: "Advice for engineering teams on architecture, database performance, and technical decisions.",
    capabilities: ["Architecture review", "Database design", "Performance"],
  },
] as const;

const loop = ["Learn", "Build", "Test", "Deploy", "Operate", "Debug", "Document"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      {/* Hero */}
      <Section className="py-16 sm:py-24">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.04em] text-text-secondary">
                Engineering · Consulting · Academy
              </p>
              <h1 className="mt-6 text-[clamp(40px,5.2vw,72px)] font-bold leading-[1.08] tracking-[-0.02em] text-text-primary">
                Backend systems built for production.
              </h1>
              <p className="mt-6 max-w-[560px] text-[18px] leading-[1.6] text-text-secondary">
                Frixel Labs builds backend infrastructure, custom software, and applied AI
                for organizations, and trains engineers to do the same through Frixel Academy.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Button href="#services" variant="primary" size="lg">
                  Explore services
                </Button>
                <Button href="#academy" variant="ghost" size="lg">
                  Frixel Academy
                </Button>
              </div>
            </div>
            <HeroCode />
          </div>
        </Container>
      </Section>

      {/* Principles */}
      <Section aria-labelledby="principles-heading" className="border-t border-border py-12 sm:py-16">
        <Container>
          <h2
            id="principles-heading"
            className="font-mono text-xs uppercase tracking-[0.04em] text-text-secondary"
          >
            How we build
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((p, i) => (
              <li key={p.title}>
                <span className="font-mono text-sm text-text-secondary">{pad(i + 1)}</span>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-text-primary">
                  {p.title}
                </h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-text-secondary">{p.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      {/* Services */}
      <Section id="services" aria-labelledby="services-heading" className="border-t border-border">
        <Container>
          <div className="max-w-[640px]">
            <h2
              id="services-heading"
              className="text-[32px] font-semibold leading-tight tracking-tight text-text-primary sm:text-[40px]"
            >
              Services
            </h2>
            <p className="mt-4 text-[18px] leading-[1.6] text-text-secondary">
              Engineering and consulting across system architecture, application development,
              and applied machine learning.
            </p>
          </div>
          <ol className="mt-12 border-t border-border">
            {services.map((s, i) => (
              <li
                key={s.title}
                className="grid gap-4 border-b border-border py-8 md:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)] md:gap-8"
              >
                <span className="font-mono text-sm text-text-secondary">{pad(i + 1)}</span>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight text-text-primary">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-[17px] leading-[1.6] text-text-secondary">
                    {s.description}
                  </p>
                </div>
                <ul
                  aria-label={`${s.title} capabilities`}
                  className="flex flex-wrap content-start gap-2 md:justify-end"
                >
                  {s.capabilities.map((c) => (
                    <li
                      key={c}
                      className="rounded-card border border-border px-3 py-1 font-mono text-[13px] text-text-secondary"
                    >
                      {c}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      {/* Academy */}
      <Section id="academy" aria-labelledby="academy-heading" className="border-t border-border">
        <Container>
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2
                id="academy-heading"
                className="text-[32px] font-semibold leading-tight tracking-tight text-text-primary sm:text-[40px]"
              >
                Frixel Academy
              </h2>
              <div className="mt-4 max-w-[640px] space-y-4 text-[18px] leading-[1.6] text-text-secondary">
                <p>
                  Practical, production-oriented developer education. The curriculum follows
                  the way real systems are built and run, not the way tutorials end.
                </p>
                <p>
                  Engineers learn to build resilient backend services, design reliable
                  database schemas, and troubleshoot production workloads.
                </p>
              </div>
            </div>
            <div className="rounded-card border border-border bg-surface-1 p-6 sm:p-8">
              <p className="font-mono text-xs uppercase tracking-[0.04em] text-text-secondary">
                The learning loop
              </p>
              <ol className="mt-6 space-y-3 font-mono text-[15px]">
                {loop.map((step, i) => (
                  <li key={step} className="flex items-baseline gap-4">
                    <span className="text-text-secondary">{pad(i + 1)}</span>
                    <span className="text-text-primary">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </Section>
    </main>
  );
}