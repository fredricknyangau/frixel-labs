import type { Metadata, Viewport } from "next";
import { Navbar, Footer } from "@/components/layout";
import { MotionProvider } from "@/components/shared/motion/motion-provider";
import { siteUrl } from "@/config/hosts";
import { siteConfig } from "@/config/site";
import { fontVariables } from "@/lib/fonts";
import "../globals.css";

/**
 * ROOT LAYOUT of the company site (ADR-0016). The Academy has its own root
 * layout in app/(academy). Navigating between the two is a full page load, which is
 * expected: they are separate sites.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  alternates: { canonical: "/" },
  openGraph: { title: siteConfig.name, description: siteConfig.description, type: "website", locale: "en_US", siteName: siteConfig.name },
};

// viewport-fit=cover lets the sticky nav and menu use env(safe-area-inset-*).
// Zoom is deliberately not restricted (no maximumScale / userScalable).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#000000", colorScheme: "dark" };

// Organization JSON-LD (Next JSON-LD guide: escape "<"). Facts only: name, positioning,
// founder (docs/10-business/reference-work.md). No address, social links or contact point.
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: siteConfig.name,
  url: siteUrl,
  logo: `${siteUrl}/icon.png`,
  description: siteConfig.description,
  founder: { "@type": "Person", name: "Fredrick Nyang'au" },
};

export default function SiteRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={fontVariables}>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-text-primary antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }} />
        <MotionProvider>
          <Navbar />
          {children}
          <Footer />
        </MotionProvider>
      </body>
    </html>
  );
}
