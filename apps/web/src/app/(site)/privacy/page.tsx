import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { contactEmail } from "@/config/contact";
import { buildMailto } from "@/lib/mailto";
import Link from "next/link";
import { academyHref } from "@/config/hosts";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy",
  description: "How Frixel Labs handles personal data when you contact us by email. Draft, pending review.",
});

// Plain-language notice for contact by email, written with Kenya's Data Protection Act, 2019 in mind.
// It is NOT drawn from /docs (the docs contain no privacy or data-protection statements) and is
// marked "Draft, pending review". Nothing here claims ODPC registration. Items we cannot know
// are listed under "To confirm before launch" rather than invented.
const deletionHref = buildMailto({
  subject: "Data deletion request",
  intro: "Please delete the personal data you hold about me.",
  questions: ["The email address I used to contact you:"],
});

export default function PrivacyPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader
        eyebrow="Legal"
        title="Privacy"
        serif="notice."
        body="How Frixel Labs handles personal data when you contact us by email."
      >
        <div className="mt-8"><Badge tone="accent">Draft, pending review</Badge></div>
      </PageHeader>
      <Section variant="ruled" aria-label="Privacy notice">
        <Block title="Who we are">
          <p>Frixel Labs is an engineering company. In this notice, &ldquo;we&rdquo; means Frixel Labs, and we decide how the personal data described here is used.</p>
        </Block>
        <Block title="What we collect">
          <p>The public pages of this website have no comment boxes and run no analytics. The contact form does not send or store anything itself: it opens your email app with your message filled in. Public pages set no cookies. This website has no accounts. Invited Academy pilot learners have accounts on the Academy site, which has its own <Link href={academyHref("/privacy")} className="underline underline-offset-4">privacy notice</Link>.</p>
          <p>We receive personal data only when you choose to email us, for example by sending the message the contact form prepares:</p>
          <BulletList
            label="Data we receive by email"
            items={[
              "your name, email address and, if you give it, your organisation, as they appear in your message",
              "what you tell us about what you are building, its stage and what you need",
              "if you register interest in the Academy pilot, what you tell us about yourself and what you want to learn",
            ]}
          />
          <p>Please do not send us sensitive personal data, passwords or secrets by email.</p>
        </Block>
        <Block title="Why we use it">
          <p>To read and reply to your message, to discuss whether and how we can help, and, for Academy interest, to understand whether there is demand for the proposed pilot before we build or publish it. We do not use it for anything else.</p>
        </Block>
        <Block title="How long we keep it">
          <p>We keep an enquiry only as long as we need it to deal with that enquiry and any work that follows from it. A fixed retention period is to be set and stated here before launch.</p>
        </Block>
        <Block title="Your rights">
          <p>Under the Data Protection Act, 2019 (Kenya) you have the right to:</p>
          <BulletList
            label="Your rights"
            items={[
              "be told how your personal data is being used",
              "access the personal data we hold about you",
              "object to our processing of it",
              "have false or misleading data corrected",
              "have your data deleted",
            ]}
          />
          <p>You may also complain to the Office of the Data Protection Commissioner if you believe your data has been mishandled.</p>
        </Block>
        <Block title="How to ask for deletion">
          <p>
            Email us from the address you used before, with the subject &ldquo;Data deletion request&rdquo;.{" "}
            <a
              href={deletionHref}
              className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Open a pre-filled deletion request
            </a>
            . {contactEmail ? "" : "The contact address is not yet published on this site."}
          </p>
        </Block>
        <Block title="To confirm before launch">
          <BulletList
            label="Items to confirm"
            items={[
              "the contact address for privacy requests",
              "which hosting and email providers handle messages, and where they store data (including outside Kenya)",
              "the retention period",
              "whether any server logs are kept, and for how long",
              "legal review of this notice",
            ]}
          />
        </Block>
      </Section>
    </main>
  );
}
