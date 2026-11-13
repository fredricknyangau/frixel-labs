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
  description: "How Frixel Labs handles personal data when you use the contact form or email us. Draft, pending review.",
});

// Plain-language notice for the contact form and email, written with Kenya's Data Protection Act, 2019 in mind.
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
        body="How Frixel Labs handles personal data when you use the contact form or email us."
      >
        <div className="mt-8"><Badge tone="accent">Draft, pending review</Badge></div>
      </PageHeader>
      <Section variant="ruled" aria-label="Privacy notice">
        <Block title="Who we are">
          <p>Frixel Labs is an engineering company. In this notice, &ldquo;we&rdquo; means Frixel Labs, and we decide how the personal data described here is used.</p>
        </Block>
        <Block title="What we collect">
          <p>The public pages of this website have no comment boxes and run no analytics. Public pages set no cookies. This website has no accounts. Invited Academy pilot learners have accounts on the Academy site, which has its own <Link href={academyHref("/privacy")} className="underline underline-offset-4">privacy notice</Link>.</p>
          <p>When you send the contact form, our server stores your message so we can answer it. We also store the time you agreed to this notice and a salted one-way hash of your IP address, used only to limit repeated submissions. If you email us directly instead, we receive what you write. In both cases we receive:</p>
          <BulletList
            label="Data we receive"
            items={[
              "your name, email address and, if you give it, your organisation",
              "what you tell us about what you are building, its stage and what you need",
              "the topic you chose on the contact page, if any",
              "if you register interest in the Academy pilot, what you tell us about yourself and what you want to learn",
            ]}
          />
          <p>We email you one confirmation that we received your message, and we reply to it. We do not send marketing email.</p>
<p>Please do not send us sensitive personal data, passwords or secrets by email.</p>
        </Block>
        <Block title="Why we use it">
          <p>To confirm and reply to your message, to discuss whether and how we can help, and, for Academy interest, to understand whether there is demand for the proposed pilot before we build or publish it. We do not use it for anything else.</p>
        </Block>
        <Block title="How long we keep it">
          <p>Enquiries sent through the contact form are deleted automatically 12 months after we last updated them. The text of the confirmation email is deleted from our systems as soon as it is sent, and we keep a delivery record (the kind of message, a masked address and whether it was delivered) for 90 days. Emails you send us directly are kept only as long as we need them for that enquiry.</p>
        </Block>
        <Block title="Service providers">
          <p>We use these providers to run the contact form:</p>
          <BulletList
            label="Service providers"
            items={[
              "Google (Gmail): sends the confirmation email to the address you gave. Google processes that email, and may do so outside Kenya",
              "Telegram: sends an internal alert to the Frixel team that an enquiry arrived. The alert has your first name, organisation and stage, and a link to our admin page. It never contains your email address or your message",
              "our hosting providers, which store the enquiry in our database",
            ]}
          />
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
            Email us from the address you used before, with the subject &ldquo;Data deletion request&rdquo;, and we will delete your enquiry and any email we hold from you.{" "}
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
              "where the hosting providers store data (including outside Kenya)",
              "whether any server logs are kept, and for how long",
              "legal review of this notice",
            ]}
          />
        </Block>
      </Section>
    </main>
  );
}
