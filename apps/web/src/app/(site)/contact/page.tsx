import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { PageHeader } from "@/components/shared/page-header";
import { CONTACT_CONTEXTS, CONTEXT_ORDER, resolveContext } from "@/features/contact-contexts";
import { ContactForm } from "@/features/contact-form";
import { academyHref } from "@/config/hosts";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  path: "/contact",
  title: "Contact",
  description: "Start a conversation with Frixel Labs: an architecture review, a technical audit, a build engagement, or interest in the Academy pilot.",
});

const steps = [
  ["You send a short note", "What you are building, the current stage, and what you need."],
  ["We work to understand the problem", "Understanding the problem comes before proposing solutions."],
  ["We propose an approach", "Scoped around the outcome you need, with trade-offs stated and realistic expectations set."],
] as const;

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const ctx = resolveContext((await searchParams).engagement);
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Contact" title={ctx.heading} body={ctx.intro}>
        <div className="mt-8">
          <Badge tone="accent" data-testid="context-badge">
            {ctx.badge}
          </Badge>
        </div>
      </PageHeader>

      <Section variant="ruled" aria-label="Contact form">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="min-w-0 px-4 py-10 sm:px-6 lg:col-span-8 lg:border-r lg:border-border/60 lg:px-10 lg:py-14">
            {ctx.slug === "academy" && (
              <p role="note" className="mb-8 rounded-lg border border-border bg-surface-1 px-4 py-3 text-sm text-text-secondary">
                The preferred way to ask for Academy access is the Academy&apos;s own{" "}
                <Link href={academyHref("/request-access?course=build-with-ai-ship-it-properly")} className="text-text-primary underline underline-offset-4">request access page</Link>
                . You can still use this form.
              </p>
            )}
            <ContactForm key={ctx.slug} context={ctx} />
          </div>
          <aside aria-label="Other ways to start" className="min-w-0 border-t border-border/60 px-4 py-10 sm:px-6 lg:col-span-4 lg:border-t-0 lg:px-8 lg:py-14">
            <p className="eyebrow">Not this one?</p>
            <ul className="mt-4 space-y-1">
              {CONTEXT_ORDER.filter((s) => s !== ctx.slug).map((s) => (
                <li key={s}>
                  <Link
                    href={`/contact?engagement=${s}`}
                    className="inline-flex min-h-11 items-center text-base text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {CONTACT_CONTEXTS[s].chip}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="eyebrow mt-10">What happens next</p>
            <ol className="mt-4 space-y-4">
              {steps.map(([t, b], i) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 font-mono text-xs text-accent">{`0${i + 1}`}</span>
                  <span>
                    <span className="block text-base font-medium text-text-primary">{t}</span>
                    <span className="block text-base leading-relaxed text-text-secondary text-pretty">{b}</span>
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </Section>
    </main>
  );
}
