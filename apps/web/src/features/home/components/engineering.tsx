import type { ReactNode } from "react";
import { Section } from "@/components/ui/section";
import { Glass } from "@/components/ui/glass";
import { Reveal } from "@/components/shared/motion/reveal";
import { engineering } from "../content";
import { BackoffBars, LogLines } from "./engineering-visuals";
import { SectionHeader } from "./section-header";

function Card({
  label,
  title,
  body,
  children,
  className = "",
  index,
}: {
  label: string;
  title: string;
  body: string;
  children: ReactNode;
  className?: string;
  index: number;
}) {
  return (
    <Reveal
      as="article"
      index={index}
      className={`group relative flex flex-col justify-between gap-8 overflow-hidden border-border/60 px-4 py-8 sm:px-6 md:p-8 lg:p-10 ${className}`}
    >
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-accent/0 blur-3xl transition-colors duration-700 group-hover:bg-accent/[0.07] max-md:hidden" />
      <div className="relative">
        <p className="eyebrow mb-3">{engineering.illustrative}</p>
        {children}
      </div>
      <div className="relative">
        <p className="eyebrow">{label}</p>
        <h3 className="mt-3 text-h3 font-medium text-balance">{title}</h3>
        <p className="mt-2 max-w-md text-base leading-relaxed text-text-secondary text-pretty">{body}</p>
      </div>
    </Reveal>
  );
}

const pre =
  "glass overflow-x-auto rounded-xl p-4 font-mono text-xs leading-[1.7] text-text-secondary sm:text-[13px]";

const LIFECYCLE = ["Requirements", "Architecture", "Implementation", "Testing", "Deployment", "Operations"];

export function Engineering() {
  const c = engineering.cards;
  return (
    <Section id="engineering" variant="ruled" aria-labelledby="engineering-heading">
      <SectionHeader
        id="engineering-heading"
        index={engineering.index}
        label={engineering.label}
        title={engineering.title}
        serif={engineering.serif}
        body={engineering.body}
      />

      <div className="grid grid-cols-1 md:grid-cols-2">
        <Card {...c.simplicity} index={0} className="border-b md:border-r">
          <pre className={pre}>
            <code>
              <span className="text-text-primary">application</span>
              {"\n"}├─ <span className="text-accent">users/</span>
              {"\n"}├─ <span className="text-accent">projects/</span>
              {"\n"}├─ <span className="text-accent">billing/</span>
              {"\n"}└─ one database
            </code>
          </pre>
        </Card>

        <Card {...c.security} index={1} className="border-b">
          <Glass className="rounded-xl p-4">
            <ol className="flex flex-wrap gap-2 font-mono text-xs text-text-secondary" aria-label="Lifecycle stages where security is considered">
              {LIFECYCLE.map((s) => (
                <li key={s} className="rounded-md border border-accent/30 bg-accent/[0.05] px-2.5 py-1 text-text-primary">
                  {s}
                </li>
              ))}
            </ol>
          </Glass>
        </Card>

        <Card {...c.reliability} index={0} className="border-b md:border-r">
          <BackoffBars />
        </Card>

        <Card {...c.testing} index={1} className="border-b">
          <pre className={pre}>
            <code>
              <span className="text-accent">✓</span> rejects invalid input{"\n"}
              <span className="text-accent">✓</span> returns a consistent error shape{"\n"}
              <span className="text-accent">✓</span> retries are safe to repeat{"\n"}
              <span className="text-accent">✓</span> denies access without authorization
            </code>
          </pre>
        </Card>

        <Card {...c.documentation} index={0} className="border-b md:border-b-0 md:border-r">
          <pre className={pre}>
            <code>
              <span className="text-text-primary">ADR-0002 · Modular monolith</span>
              {"\n"}Status       <span className="text-accent">Accepted</span>
              {"\n"}Context      what forced the decision
              {"\n"}Decision     what we chose
              {"\n"}Consequences what we accepted
            </code>
          </pre>
        </Card>

        <Card {...c.observability} index={1}>
          <LogLines />
        </Card>
      </div>
    </Section>
  );
}
