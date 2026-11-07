import Link from "next/link";
import { LearnerSidebar } from "@/components/academy/learner-sidebar";
import { Logo } from "@/components/layout/logo";
import { siteHref, academyHref } from "@/config/hosts";
import { apiGet } from "@/lib/api";
import type { Prefs } from "@/features/study/types";

type Me = { user: { displayName: string } | null };

/**
 * Learner shell (Sidebar board). Signed in: sticky sidebar from 900px, a Menu top bar below it.
 * Signed out (login/invite pages): a bare lockup only. The .study wrapper carries the saved paper theme and Plain reading.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await apiGet<Me>("/auth/me");
  const user = me.ok ? me.data.user : null;
  const prefs = user ? await apiGet<Prefs>("/academy/me/preferences") : null; // 401 on login/invite pages => defaults, no nav
  const p = prefs?.ok ? prefs.data : null;
  return (
    <div className="study flex min-h-screen flex-1 flex-col min-[900px]:flex-row" data-paper={p?.paperTheme ?? "cream"} data-plain={p?.plainReading ? "true" : "false"}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas">
        Skip to content
      </a>
      {user && <LearnerSidebar name={user.displayName} />}
      <div className="flex min-w-0 flex-1 flex-col">
        {!user && (
          <header className="gutter mx-auto flex h-14 w-full max-w-6xl items-center" data-learner-header>
            <Link href={academyHref("/")} aria-label="Frixel Academy home" className="-mx-2 inline-flex min-h-11 items-center gap-2 px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <Logo className="h-5 sm:h-6" />
              <span className="border-l border-border pl-2 text-sm font-medium">Academy</span>
            </Link>
          </header>
        )}
        {children}
        <footer className="gutter mx-auto w-full max-w-6xl border-t border-border/60 py-4 text-sm">
          <Link href={siteHref("/")} className="inline-flex min-h-11 items-center text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">← Back to Frixel Labs</Link>
        </footer>
      </div>
    </div>
  );
}
