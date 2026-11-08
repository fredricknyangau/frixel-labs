import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

// The CSP nonce (src/proxy.ts) is per request, so no page may be prerendered: a static page
// would ship scripts without the nonce and `strict-dynamic` would block them.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Frixel Admin", template: "%s · Frixel Admin" },
  description: "Frixel Labs operations console.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
