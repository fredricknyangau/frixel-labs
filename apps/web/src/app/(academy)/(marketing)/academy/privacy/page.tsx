import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { contactEmail } from "@/config/contact";
import { academyHref, siteHref } from "@/config/hosts";
import { academyMetadata } from "@/lib/metadata";
import { buildMailto } from "@/lib/mailto";

export const metadata = academyMetadata({
  path: "/privacy",
  title: "Privacy",
  description: "How Frixel Academy handles personal data for pilot learner accounts, progress and quiz attempts. Draft, pending review.",
});

// Draft notice for the Academy pilot, written with Kenya's Data Protection Act, 2019 in mind.
// Not drawn from /docs. Marked "Draft, pending review". Nothing here claims ODPC registration.
// Items we cannot know are listed under "To confirm before launch" rather than invented.
const deletionHref = buildMailto({
  subject: "Academy data deletion request",
  intro: "Please delete my Academy account and the learning data you hold about me.",
  questions: ["The e-mail address of my Academy account:"],
});

export default function AcademyPrivacyPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader eyebrow="Legal" title="Academy privacy" serif="notice." body="How Frixel Academy handles personal data for invited pilot learners.">
        <div className="mt-8"><Badge tone="accent">Draft, pending review</Badge></div>
      </PageHeader>
      <Section variant="ruled" aria-label="Academy privacy notice">
        <Block title="Who we are">
          <p>Frixel Academy is run by Frixel Labs, an engineering company. In this notice, &ldquo;we&rdquo; means Frixel Labs, and we decide how the personal data described here is used. Data you send by email or the contact form when you contact the company is covered by the <Link href={siteHref("/privacy")} className="underline underline-offset-4">Frixel Labs privacy notice</Link>.</p>
        </Block>
        <Block title="What we store for pilot learner accounts">
          <p>Accounts are by invitation only. If you accept an invitation and use the Academy learner area, we store the following, on our own database server:</p>
          <BulletList
            label="Data stored for Academy accounts"
            items={[
              "account details: your e-mail address, the name you entered, your role, and when the account was created",
              "your password, stored only as a salted argon2id hash. We cannot read it",
              "sign-in sessions: a hash of your session token, when it was created, last used and when it expires. The raw token exists only in your browser cookie",
              "sign-in attempts: a hash of the e-mail address typed, the IP address, the time and whether it succeeded, used to block password guessing",
              "course access: which courses you were given access to, by whom, and when",
              "learning progress: which lessons you opened, confirmed as understood and completed, with timestamps",
              "quiz attempts: your answers, score, whether you passed, the time, and which version of the lesson you saw",
              "study preferences: Plain reading, paper theme, focus and break length, weekly session target, default study method",
              "study sessions: the goal you typed, outcomes chosen, planned time, method, and the start, pause and end times of each focus block",
              "method trials: which method you tried and your \u201cdid it help?\u201d ratings",
              "journal entries: what you wrote under \u201cI learned / what was hard / next time\u201d. Only you can read them. Staff cannot, and they are never used in any statistic. You can edit or delete them",
              "review items: questions you missed and when they are next due; your map twigs (short notes you add to the learning map); and which setup steps you ticked",
              "capstone work: your decision records, AI-use disclosure and defence outcome, visible to you and the reviewer",
              "portfolio (optional): nothing is public unless you choose items, pick a web address and confirm consent. You can switch it off at any time",
            ]}
          />
          <p>Access requests (the form on the request-access page, no account needed): name, e-mail, course of interest, experience level, hours per week band, device, a short note on why you want to join, the time you consented, and a salted one-way hash of your IP address used only to limit repeated submissions. We use these only to decide and contact you about pilot places. Submitting the same request twice does not create a second record. We email you a confirmation that we received it, and later our decision (an invitation link if you are accepted, or a short note if not). We do not send marketing email.</p>
          <p>Service providers: Google (Gmail) sends the emails about your request and your invitation, and may process them outside Kenya. Telegram carries an internal alert to the Frixel team when a request or feedback note arrives; the alert has a first name, the course and experience level, or the page a note was sent from, and a link to our admin page. It never contains your email address, your answers or your feedback text.</p>
          <p>Email retention: the content of an email is deleted from our systems as soon as it is sent. We keep a delivery record (the kind of message, a masked address and whether it was delivered) for 90 days.</p>
          <p>Public statistics: the outcomes page shows totals and medians across learners only. Any figure based on fewer than 10 learners is hidden. It never shows individuals.</p>
          <p>Study timers, drafts: your quiz answers, journal text and session goal may be kept in your browser&rsquo;s local storage as a draft until our server confirms they are saved, then removed. Read-aloud, Plain reading and paper theme are also saved with your account.</p>
          <p>We use this to let you sign in, show your progress, score your quizzes, keep the service secure, and understand whether the pilot works. We do not sell it, show adverts, or use it for profiling. The Academy does not use third-party analytics.</p>
          <p>Cookies and browser storage: signing in sets one essential cookie that keeps you signed in. It is HttpOnly, SameSite=Lax, and Secure on HTTPS. The lesson reader can remember your &ldquo;plain reading&rdquo; choice in your browser&rsquo;s local storage; that choice never leaves your device. Read-aloud uses your browser&rsquo;s own speech feature; the lesson text is not sent to us for that.</p>
          <p>Server logs record a request id, the route, the status, how long it took and your account id. They do not record passwords, session tokens, invite links, cookies or request bodies.</p>
          <p>Retention and deletion: progress and quiz attempts are kept while your account exists so you can review them. Sign-in attempt records are only needed for recent guessing detection, but automatic clean-up has not been built yet. A fixed retention period will be set and stated here before real learners are invited. You can ask us to delete your account and learning data at any time; at present an operator carries this out by hand after you email us (see below).</p>
        </Block>
        <Block title="Your rights">
          <p>Under the Data Protection Act, 2019 (Kenya) you have the right to:</p>
          <BulletList label="Your rights" items={["be told how your personal data is being used","access the personal data we hold about you","object to our processing of it","have false or misleading data corrected","have your data deleted"]} />
          <p>You may also complain to the Office of the Data Protection Commissioner if you believe your data has been mishandled.</p>
        </Block>
        <Block title="How to ask for deletion">
          <p>
            Email us from the address of your Academy account with the subject &ldquo;Academy data deletion request&rdquo;.{" "}
            <a href={deletionHref} className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Open a pre-filled deletion request</a>
            . {contactEmail ? "" : "The contact address is not yet published on this site."}
          </p>
        </Block>
        <Block title="To confirm before launch">
          <BulletList label="Items to confirm" items={[
            "the contact address for privacy requests",
            "which hosting providers store Academy data, and where (including outside Kenya)",
            "the retention period, automatic clean-up of sign-in attempt records, and a documented account-deletion procedure",
            "legal review of this notice",
          ]} />
        </Block>
        <div className="px-4 py-8 sm:px-6 lg:px-10"><Link href={academyHref("/")} className="inline-flex min-h-11 items-center underline underline-offset-4">Back to Frixel Academy</Link></div>
      </Section>
    </main>
  );
}
