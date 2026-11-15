import Link from "next/link";
import { cookies } from "next/headers";
import { Logo } from "@/components/layout/logo";
import { siteHref, academyHref } from "@/config/hosts";
import { apiGet } from "@/lib/api";
import { SkipLink } from "@/features/learn/shell/skip-link";
import { LearnerShell } from "@/features/learn/shell/learner-shell";
import { parseSidebar, parseTools, SIDEBAR_COOKIE, TOOLS_COOKIE } from "@/features/learn/shell/layout-state";
import type { Prefs, ToolState, Unlocks, Week } from "@/features/study/types";
import { ArrowLeftIcon } from "@/components/ui/icons";

type Me = { user: { id: string; displayName: string } | null };

/**
 * Learner shell. Signed in: fixed app bar, sidebar / rail (medium+), bottom nav (compact). The sidebar and session-tools
 * state come from layout cookies read here, so the first paint is correct with no flash. Signed out (login/invite):
 * a bare lockup only. The .study wrapper carries the saved paper theme and Plain reading.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // One round trip, not three in a row: the session check, the preferences and the week are independent reads. Signed out
  // (login and invite pages) the two learner reads answer 401 and are ignored, so nothing is lost by asking together.
  const [me, prefs, week, unlocks] = await Promise.all([apiGet<Me>("/auth/me"), apiGet<Prefs>("/academy/me/preferences"), apiGet<Week>("/academy/me/week"), apiGet<Unlocks>("/academy/me/unlocks")]);
  const user = me.ok ? me.data.user : null;
  const p = user && prefs.ok ? prefs.data : null;
  const w = user && week.ok ? week.data : null;
  const u = user && unlocks.ok ? unlocks.data : null;
  const lockLabel = (t: ToolState) => (t.open ? undefined : t.need - t.have > 1 ? `${t.need - t.have} MORE SESSIONS` : t.need > 1 ? "1 MORE SESSION" : "LOCKED");
  const locks = u ? { journal: lockLabel(u.journal), review: lockLabel(u.review), trial: lockLabel(u.method) } : undefined;
  const jar = await cookies();

  const footer = (
    <footer className="gutter mx-auto w-full max-w-6xl border-t border-border/60 py-4 text-sm">
      <Link href={siteHref("/")} className="inline-flex min-h-11 items-center text-text-secondary underline-offset-4 hover:text-text-primary hover:underline"><ArrowLeftIcon className="mr-1.5" />Back to Frixel Labs</Link>
    </footer>
  );
  return (
    <div className="study flex min-h-dvh flex-1 flex-col" data-paper={p?.paperTheme ?? "cream"} data-plain={p?.plainReading ? "true" : "false"}>
      <SkipLink className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas" />
      {user ? (
        <LearnerShell userId={user.id} name={user.displayName} counts={{ reviewDue: w?.reviewDue ?? 0, lessonCode: w?.next?.code ?? null, locks }}
          initialSidebar={parseSidebar(jar.get(SIDEBAR_COOKIE)?.value)} initialTools={parseTools(jar.get(TOOLS_COOKIE)?.value)}>
          {children}
          {footer}
        </LearnerShell>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="gutter mx-auto flex h-14 w-full max-w-6xl items-center" data-learner-header>
            <Link href={academyHref("/")} aria-label="Frixel Academy home" className="-mx-2 inline-flex min-h-11 items-center gap-2 px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <Logo className="h-5 sm:h-6" />
              <span className="border-l border-border pl-2 text-sm font-medium">Academy</span>
            </Link>
          </header>
          {children}
          {footer}
        </div>
      )}
    </div>
  );
}
