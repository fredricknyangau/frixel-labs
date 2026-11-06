import { Badge } from "@/components/ui/badge";
import { NotebookPanel } from "@/components/notebook";
import { Section } from "@/components/ui/section";
import { PageHeader } from "@/components/shared/page-header";
import { academyHref } from "@/config/hosts";
import { CONTACT_CONTEXTS, type ContactContext } from "@/features/contact-contexts";
import { ContactForm } from "@/features/contact-form";
import { academyMetadata } from "@/lib/metadata";

export const metadata = academyMetadata({
  path: "/request-access",
  title: "Request access",
  description: "Ask for an invitation to the Frixel Academy pilot. Access is by invitation during the pilot.",
});

// The Academy owns this page; it reuses the contact form and the single mailto helper.
// Nothing is sent by this site: the form opens the visitor's email app.
const context: ContactContext = {
  ...CONTACT_CONTEXTS.academy,
  slug: "academy",
  badge: "Frixel Academy · Pilot access",
  topic: "Academy access",
  heading: "Request access to the Academy pilot",
  intro:
    "Access is by invitation during the pilot. Tell us a little about yourself and what you want to learn. A request is not an enrolment, and we do not promise a place, a date or a price.",
  placeholder: "Example: I am a self-taught developer who wants a coherent path into backend engineering.",
};

const STAGES = ["Complete beginner", "Self-taught developer", "Early-career developer", "Working developer", "Not sure"] as const;

export default async function RequestAccessPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  const raw = (await searchParams).course;
  // Only a plain slug is accepted for preselection; anything else is ignored.
  const course = typeof raw === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw) ? raw : undefined;
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Frixel Academy" title={context.heading} body={context.intro}>
        <div className="mt-8"><Badge tone="accent">{context.badge}</Badge></div>
      </PageHeader>
      <Section variant="ruled" aria-label="Request access form">
        <div className="min-w-0 px-4 py-10 sm:px-6 lg:px-10 lg:py-14"><NotebookPanel variant="ruled" className="p-5 pl-12 sm:p-8 sm:pl-14">
          {course && <p className="mb-6 text-sm text-text-secondary">Course of interest: <span className="font-mono text-text-primary">{course}</span></p>}
          <ContactForm
            context={context}
            variant={{
              privacyHref: academyHref("/privacy"),
              extraFields: course ? [["Course of interest", course]] : [],
              buildingLabel: "What do you want to learn?",
              buildingHint: "A sentence or two is enough.",
              stageLabel: "Your background",
              stages: STAGES,
              needLabel: "What would help you most",
            }}
          />
        </NotebookPanel></div>
      </Section>
    </main>
  );
}
