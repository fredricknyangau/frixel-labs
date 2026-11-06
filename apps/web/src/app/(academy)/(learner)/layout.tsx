import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { LogoutButton } from "@/features/auth/logout-button";
import { academyHref, siteHref } from "@/config/hosts";
import { apiGet } from "@/lib/api";

type Me = { user: { displayName: string } | null };

/** Compact learner shell: no marketing footer, no marketing nav. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await apiGet<Me>("/auth/me");
  const user = me.ok ? me.data.user : null;
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas">
        Skip to content
      </a>
      <header className="sticky top-0 z-50 border-b border-border/60 bg-black/90 pt-[env(safe-area-inset-top)]">
        <div className="gutter mx-auto flex h-14 max-w-6xl items-center justify-between gap-3">
          <Link href={user ? "/learn" : academyHref("/")} aria-label="Frixel Academy home" className="-mx-2 inline-flex min-h-11 items-center px-2"><Logo /></Link>
          <nav aria-label="Learner navigation" className="flex items-center gap-1">
            {user ? (
              <>
                <Link href="/learn" className="inline-flex min-h-11 items-center px-3 text-sm text-text-secondary hover:text-text-primary">Dashboard</Link>
                <span className="hidden text-sm text-text-secondary sm:inline">{user.displayName}</span>
                <LogoutButton />
              </>
            ) : (
              <Link href={academyHref("/")} className="inline-flex min-h-11 items-center px-3 text-sm text-text-secondary hover:text-text-primary">Academy</Link>
            )}
          </nav>
        </div>
      </header>
      {children}
      <footer className="gutter mx-auto w-full max-w-6xl border-t border-border/60 py-4 text-sm">
        <Link href={siteHref("/")} className="inline-flex min-h-11 items-center text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">← Back to Frixel Labs</Link>
      </footer>
    </>
  );
}
