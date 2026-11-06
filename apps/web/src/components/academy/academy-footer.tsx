import Link from "next/link";
import { academyHref, siteHref } from "@/config/hosts";

const link = "inline-flex min-h-11 items-center text-sm text-text-secondary underline-offset-4 hover:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** Academy footer. Not used in the learner area (compact shell). */
export function AcademyFooter() {
  return (
    <footer className="mt-auto border-t border-border/60">
      <div className="gutter mx-auto flex max-w-6xl flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">
          Frixel Academy, <Link href={siteHref("/")} className="text-text-primary underline underline-offset-4">a Frixel Labs initiative</Link>.
        </p>
        <nav aria-label="Academy footer" className="flex flex-wrap gap-x-5">
          <Link href={academyHref("/privacy")} className={link}>Privacy</Link>
          <Link href={academyHref("/request-access")} className={link}>Request access</Link>
          <Link href={academyHref("/login")} className={link}>Learner sign-in</Link>
        </nav>
      </div>
    </footer>
  );
}
