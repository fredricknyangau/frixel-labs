import Link from "next/link";
import { LearnerHeader } from "@/components/academy/learner-header";
import { siteHref } from "@/config/hosts";

/** Compact learner shell: no marketing footer, no marketing nav. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas">
        Skip to content
      </a>
      <LearnerHeader />
      {children}
      <footer className="gutter mx-auto w-full max-w-6xl border-t border-border/60 py-4 text-sm">
        <Link href={siteHref("/")} className="inline-flex min-h-11 items-center text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">← Back to Frixel Labs</Link>
      </footer>
    </>
  );
}
