import type { Metadata, Viewport } from "next";
import { MotionProvider } from "@/components/shared/motion/motion-provider";
import { academyUrl, siteUrl } from "@/config/hosts";
import { academyFontVariables } from "@/lib/fonts";
import "../globals.css";

/**
 * ROOT LAYOUT of Frixel Academy (ADR-0016): its own <html>/<body>, metadataBase and JSON-LD.
 * Same fonts and design tokens as the company site. The Instrument Serif display
 * accent is available to Academy MARKETING headings only (PageHeader); the learner
 * area (/learn, /login, /invite) never uses it.
 */
const description =
  "Frixel Academy is a proposed, practical engineering learning environment from Frixel Labs, currently in an invite-only pilot.";

export const metadata: Metadata = {
  metadataBase: new URL(academyUrl),
  title: { default: "Frixel Academy", template: "%s · Frixel Academy" },
  description,
  openGraph: { title: "Frixel Academy", description, type: "website", locale: "en_US", siteName: "Frixel Academy" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#000000", colorScheme: "dark" };

// EducationalOrganization only. No Course JSON-LD until a course is actually published.
const academyJsonLd = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "Frixel Academy",
  url: academyUrl,
  description,
  parentOrganization: { "@type": "Organization", name: "Frixel Labs", url: siteUrl },
};

export default function AcademyRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={academyFontVariables}>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-text-primary antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(academyJsonLd).replace(/</g, "\\u003c") }} />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
