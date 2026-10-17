import React from "react";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";

interface ServiceItem {
  title: string;
  description: string;
}

const services: readonly ServiceItem[] = [
  {
    title: "Backend engineering",
    description:
      "We design, build, and maintain server-side architectures, robust APIs, and data processing systems.",
  },
  {
    title: "Custom software",
    description:
      "We develop end-to-end software applications built to meet specific operational and technical requirements.",
  },
  {
    title: "AI solutions",
    description:
      "We integrate machine learning models and intelligent data pipelines into existing operational workflows.",
  },
  {
    title: "Technical consulting",
    description:
      "We advise engineering teams on system architecture, database performance, and technical decision-making.",
  },
];

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      {/* Hero Section */}
      <Section className="py-20 sm:py-32">
        <Container>
          <div className="max-w-[760px]">
            <h1 className="font-bold text-[clamp(56px,7vw,96px)] tracking-[-0.02em] leading-[1.08] text-text-primary">
              Engineering company and technical academy.
            </h1>
            <p className="mt-8 max-w-[640px] text-[18px] leading-[1.6] text-text-secondary">
              Frixel Labs develops backend infrastructure, custom software applications,
              and applied AI systems. Through Frixel Academy, we deliver practical,
              production-oriented education for software engineers.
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
        </Container>
      </Section>

      {/* Services Section */}
      <Section id="services" aria-labelledby="services-heading" className="border-t border-border">
        <Container>
          <div className="max-w-[640px]">
            <h2
              id="services-heading"
              className="text-[32px] sm:text-[40px] font-semibold tracking-tight text-text-primary leading-tight"
            >
              Services
            </h2>
            <p className="mt-4 text-[18px] leading-[1.6] text-text-secondary">
              We provide engineering and consulting services across system architecture,
              application development, and applied machine learning.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {services.map((service) => (
              <div
                key={service.title}
                className="rounded-card border border-border bg-surface-1 p-6 sm:p-8 shadow-none"
              >
                <h3 className="text-xl font-semibold tracking-tight text-text-primary">
                  {service.title}
                </h3>
                <p className="mt-3 text-[17px] leading-[1.6] text-text-secondary">
                  {service.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* Academy Section */}
      <Section id="academy" aria-labelledby="academy-heading" className="border-t border-border">
        <Container>
          <div className="max-w-[640px]">
            <h2
              id="academy-heading"
              className="text-[32px] sm:text-[40px] font-semibold tracking-tight text-text-primary leading-tight"
            >
              Frixel Academy
            </h2>
            <div className="mt-4 space-y-4 text-[18px] leading-[1.6] text-text-secondary">
              <p>
                Frixel Academy delivers practical, production-oriented developer education.
                The curriculum emphasizes real-world engineering practices, disciplined system
                design, and core operational fundamentals.
              </p>
              <p>
                Engineers learn how to build resilient backend services, design reliable database
                schemas, and troubleshoot complex production workloads.
              </p>
            </div>
          </div>
        </Container>
      </Section>

      {/* Closing Line Section */}
      <Section className="border-t border-border py-12 sm:py-16">
        <Container>
          <p className="max-w-[640px] text-[17px] sm:text-[18px] leading-[1.6] text-text-secondary">
            To work with us or review our curriculum, reference our{" "}
            <Link
              href="#services"
              className="font-medium text-text-primary underline underline-offset-4 hover:text-accent transition-colors duration-100 ease-brand rounded-card px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              engineering services
            </Link>{" "}
            and{" "}
            <Link
              href="#academy"
              className="font-medium text-text-primary underline underline-offset-4 hover:text-accent transition-colors duration-100 ease-brand rounded-card px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              academy
            </Link>{" "}
            sections above.
          </p>
        </Container>
      </Section>
    </main>
  );
}
