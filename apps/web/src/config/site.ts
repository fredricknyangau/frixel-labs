export interface NavItem {
  title: string;
  href: string;
}

export interface SiteConfig {
  name: string;
  description: string;
  navItems: readonly NavItem[];
  footerLinks: readonly NavItem[];
}

export const siteConfig: SiteConfig = {
  name: "Frixel Labs",
  description:
    "Engineering company delivering backend engineering, custom software, AI solutions, and technical consulting, alongside practical developer education via Frixel Academy.",
  navItems: [
    {
      title: "Services",
      href: "#services",
    },
    {
      title: "Academy",
      href: "#academy",
    },
  ],
  footerLinks: [
    {
      title: "Services",
      href: "#services",
    },
    {
      title: "Academy",
      href: "#academy",
    },
  ],
} as const;
