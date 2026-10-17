import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Navbar, Footer } from "@/components/layout";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Frixel Labs",
  description:
    "Engineering company delivering backend engineering, custom software, AI solutions, and technical consulting, alongside practical developer education via Frixel Academy.",
  openGraph: {
    title: "Frixel Labs",
    description:
      "Engineering company delivering backend engineering, custom software, AI solutions, and technical consulting, alongside practical developer education via Frixel Academy.",
    type: "website",
    locale: "en_US",
    siteName: "Frixel Labs",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-canvas text-text-primary font-sans antialiased">
        <Navbar />
        {children}
        <Footer />
      </body>
    </html>
  );
}
