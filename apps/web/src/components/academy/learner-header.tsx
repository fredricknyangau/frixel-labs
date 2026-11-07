import Link from "next/link";
import { FocusTimer } from "@/features/study/focus-timer";
import { Logo } from "@/components/layout/logo";
import { LogoutButton } from "@/features/auth/logout-button";
import { ListenShortcut } from "@/components/academy/listen-shortcut";
import { Menu } from "@/components/academy/menu";
import { academyHref } from "@/config/hosts";
import { apiGet } from "@/lib/api";
import type { Dashboard } from "@/features/learn/types";

type Me = { user: { displayName: string } | null };
const item = "flex min-h-11 items-center rounded px-3 text-sm hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** Learner app header: the Academy lockup, course switcher, a read-aloud shortcut (lesson pages) and the account menu. */
export async function LearnerHeader() {
  const me = await apiGet<Me>("/auth/me");
  const user = me.ok ? me.data.user : null;
  const dash = user ? await apiGet<Dashboard>("/learn/dashboard") : null; // fetch() GETs are de-duplicated within one render pass
  const courses = dash?.ok ? dash.data.courses : [];
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-black/95 pt-[env(safe-area-inset-top)]" data-learner-header>
      <div className="gutter mx-auto flex h-14 max-w-6xl items-center justify-between gap-2">
        <Link href={user ? "/learn" : academyHref("/")} aria-label="Frixel Academy home" className="-mx-2 inline-flex min-h-11 shrink-0 items-center gap-2 px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <Logo className="h-5 sm:h-6" />
          <span className="hidden border-l border-border pl-2 text-sm font-medium min-[400px]:inline">Academy</span>
        </Link>
        <nav aria-label="Learner navigation" className="flex items-center gap-1">
          {user ? (
            <>
              <Link href="/learn" className="hidden min-h-11 items-center px-3 text-sm text-text-secondary hover:text-text-primary md:inline-flex">Dashboard</Link>
              <Link href="/learn/review" className="hidden min-h-11 items-center px-3 text-sm text-text-secondary hover:text-text-primary lg:inline-flex">Review</Link>
              <span className="hidden min-[400px]:contents"><Menu label="Courses" hideLabelBelowSm icon={<svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}>
                <p className="px-3 py-1 font-mono text-[0.7rem] uppercase tracking-[0.08em] text-text-secondary">Your courses</p>
                {courses.length === 0 && <p className="px-3 py-2 text-sm text-text-secondary">No courses yet.</p>}
                <ul>{courses.map((c) => <li key={c.slug}><Link className={item} href={`/learn/courses/${c.slug}`}>{c.title}</Link></li>)}</ul>
                <Link className={`${item} border-t border-border`} href="/learn">Dashboard</Link>
              </Menu></span>
              <FocusTimer />
              <span className="hidden min-[400px]:contents"><ListenShortcut /></span>
              <Menu label="Account" hideLabelBelowSm icon={<svg aria-hidden viewBox="0 0 16 16" className="size-4"><circle cx="8" cy="5.5" r="2.7" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M2.8 13.5c.6-2.6 2.6-3.8 5.2-3.8s4.6 1.2 5.2 3.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>}>
                <p className="px-3 py-2 text-sm"><span className="text-text-secondary">Signed in as</span><br /><span className="font-medium">{user.displayName}</span></p>
                <LogoutButton />
              </Menu>
            </>
          ) : (
            <Link href={academyHref("/")} className="inline-flex min-h-11 items-center px-3 text-sm text-text-secondary hover:text-text-primary">Academy</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
