import Link from "next/link";
import { cookies } from "next/headers";
import { Logo } from "@/components/layout/logo";
import { academyHref } from "@/config/hosts";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { routes } from "@/lib/routes";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";
const NAV = [
  { title: "How it works", href: "/#how-it-works" },
  { title: "Pilot path", href: "/#pilot-path" },
  { title: "FAQ", href: "/#faq" },
] as const;

/**
 * Academy header (marketing pages). Server component: it reads the session cookie's
 * PRESENCE to show "My learning" instead of "Sign in" (the API remains the real
 * authority). Below md the links collapse into a <details> disclosure so the bar
 * never wraps, even at 320px, and no client JavaScript is needed.
 */
export async function AcademyHeader() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const account = signedIn ? { title: "My learning", href: routes.learnHref() } : { title: "Sign in", href: "/login" };
  const link = `inline-flex min-h-11 items-center rounded-full px-3 text-sm whitespace-nowrap text-text-secondary hover:text-text-primary ${focusRing}`;
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas focus:outline-none">Skip to content</a>
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-black pt-[env(safe-area-inset-top)]">
        <div className="gutter mx-auto flex h-16 max-w-6xl items-center justify-between gap-2">
          <Link href={academyHref("/")} aria-label="Frixel Academy home" className={`-mx-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 ${focusRing}`}>
            <Logo className="h-6" />
            <span className="border-l border-border pl-2 text-sm font-medium text-text-primary">Academy</span>
          </Link>
          <nav aria-label="Academy navigation" className="flex items-center gap-1">
            <ul className="hidden items-center gap-1 md:flex">
              {NAV.map((n) => <li key={n.href}><Link href={academyHref(n.href)} className={link}>{n.title}</Link></li>)}
            </ul>
            <Link href={academyHref(account.href)} className={`${link} text-text-primary`}>{account.title}</Link>
            {!signedIn && <Link href={academyHref("/request-access")} className={`hidden min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold whitespace-nowrap text-canvas min-[480px]:inline-flex ${focusRing}`}>Request pilot access</Link>}
            <details className="relative md:hidden">
              <summary className={`flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-full border border-border px-3 text-sm ${focusRing}`} aria-label="Academy menu">Menu</summary>
              <ul className="absolute right-0 mt-2 w-56 rounded-lg border border-border bg-surface-1 p-2 shadow-lg">
                {NAV.map((n) => <li key={n.href}><Link href={academyHref(n.href)} className="flex min-h-11 items-center rounded px-3 text-sm hover:bg-surface-2">{n.title}</Link></li>)}
                <li><Link href={academyHref("/request-access")} className="flex min-h-11 items-center rounded px-3 text-sm hover:bg-surface-2">Request access</Link></li>
              </ul>
            </details>
          </nav>
        </div>
      </header>
    </>
  );
}
