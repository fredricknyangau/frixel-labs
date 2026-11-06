export interface NavItem {
  title: string;
  href: string;
}

export interface FooterGroup {
  title: string;
  links: readonly NavItem[];
}

export interface SiteConfig {
  name: string;
  description: string;
  /** Where the general "Request a consultation" call to action points. */
  contactHref: string;
  ctaLabel: string;
  tagline: string;
  navItems: readonly NavItem[];
  footerGroups: readonly FooterGroup[];
}

const ctaLabel = "Request a consultation";

/** Every call to action opens the context-aware contact page, which builds the mailto. */
const contactHref = "/contact?engagement=general";
const academyInterestHref = "/contact?engagement=academy";

export const siteConfig: SiteConfig = {
  name: "Frixel Labs",
  description:
    "Frixel Labs is an engineering company that builds software, provides technical consulting, and develops engineers through practical technical education.",
  contactHref,
  ctaLabel,
  // Company mission statement (docs/00-company/mission-vision-purpose.md).
  tagline: "Build exceptional software while developing exceptional engineers.",
  navItems: [
    { title: "Services", href: "/services" },
    { title: "Work", href: "/#work" },
    { title: "Academy", href: "/academy" },
    { title: "Company", href: "/company" },
  ],
  footerGroups: [
    {
      title: "Company",
      links: [
        { title: "Company", href: "/company" },
        { title: "Work", href: "/#work" },
        { title: "Contact", href: "/contact" },
      ],
    },
    {
      title: "Services",
      links: [
        { title: "Services", href: "/services" },
        { title: "Engineering practices", href: "/#engineering" },
      ],
    },
    {
      title: "Academy",
      links: [
        { title: "Academy", href: "/academy" },
        { title: "Register interest", href: "/academy#register-interest" },
      ],
    },
    {
      title: "Legal",
      links: [{ title: "Privacy", href: "/privacy" }],
    },
  ],
} as const;

/** Targets for the Academy interest CTA, shared by the homepage and /academy. */
export { academyInterestHref };
