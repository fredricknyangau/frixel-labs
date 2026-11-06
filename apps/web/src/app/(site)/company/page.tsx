import { Section } from "@/components/ui/section";
import { Block, BulletList, PageHeader } from "@/components/shared/page-header";
import { Decisions } from "@/features/home/components/decisions";
import { founder } from "@/features/home/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  path: "/company",
  title: "Company",
  description: "The mission, vision, purpose, values and engineering philosophy of Frixel Labs.",
});

// Sources: docs/00-company/blueprint.md §2-§3; mission-vision-purpose.md; core-values.md §3-§10;
// engineering-philosophy.md §2, §29. Wording follows the docs.
const values = [
  ["Engineering Excellence", "We build software we are proud to operate, maintain, and stand behind."],
  ["Continuous Learning", "Every project should make us better engineers."],
  ["Ownership", "We take responsibility for outcomes, not merely assigned tasks."],
  ["Integrity", "We tell the truth, especially when the truth is inconvenient."],
  ["Simplicity", "Prefer the simplest solution that reliably solves the problem."],
  ["Customer Success", "We measure our work by the value it creates, not merely by what we deliver."],
  ["Collaboration", "Strong engineering comes from strong teams."],
  ["Long-Term Thinking", "We build for the company and engineers who will come after us."],
] as const;

export default function CompanyPage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <PageHeader
        eyebrow="Company"
        title="An engineering company,"
        serif="first."
        body="Frixel Labs is an engineering company that builds software, provides technical consulting, and develops engineers through practical technical education."
      />
      <Section variant="ruled" aria-label="Company foundations">
        <Block title="Mission">
          <p className="text-lead text-text-primary">Build exceptional software while developing exceptional engineers.</p>
          <p>Two equally important responsibilities: building software that solves real problems, and investing in practical developer education grounded in real engineering.</p>
        </Block>
        <Block title="Purpose">
          <p className="text-lead text-text-primary">Create meaningful technology while creating opportunities for engineers to grow.</p>
        </Block>
        <Block title="Vision">
          <p className="text-lead text-text-primary">
            Become a respected engineering organization known for exceptional software, practical engineering expertise, developer education, open-source contribution, and eventually technology products.
          </p>
          <p>Products are a long-term direction, not the current definition of the business. Frixel is intentionally being built as an engineering company first.</p>
        </Block>
        <Block title="Values">
          <ul className="space-y-4" aria-label="Core values">
            {values.map(([name, line]) => (
              <li key={name}>
                <p className="font-medium text-text-primary">{name}</p>
                <p>{line}</p>
              </li>
            ))}
          </ul>
        </Block>
        <Block title="Engineering philosophy">
          <p className="text-lead text-text-primary">
            Build software that is reliable, understandable, secure, maintainable, and capable of evolving with the problem it solves.
          </p>
          <BulletList
            label="Engineering principles"
            items={[
              "Simplicity over unnecessary complexity",
              "Maintainability over short-term convenience",
              "Security by design",
              "Documentation as part of engineering",
              "Testing as part of development",
              "Observability in production",
              "Measurable performance",
              "Automation over repetitive manual work",
            ]}
          />
          <p>Simple systems. Clear boundaries. Strong engineering. Continuous learning.</p>
        </Block>
        <Block title="Founder">
          {/* Source: docs/10-business/reference-work.md. */}
          <p className="text-lead text-text-primary">
            {founder.name}, {founder.role}
          </p>
          <BulletList label="About the founder" items={founder.bio} />
          <p>
            <a
              href={founder.portfolio.href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex min-h-11 items-center font-medium text-text-primary underline underline-offset-4 hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {founder.portfolio.label} (opens in a new tab) ↗
            </a>
          </p>
        </Block>
      </Section>
      <Decisions all headingId="company-decisions-heading" />
    </main>
  );
}
