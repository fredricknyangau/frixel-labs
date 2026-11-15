import Link from "next/link";
import { routes } from "@/lib/routes";

const TABS = [
  { id: "today", label: "Today", href: routes.learnHref() },
  { id: "progress", label: "Progress", href: routes.progressHref() },
  { id: "journal", label: "Journal", href: routes.journalHref() },
] as const;
export type DashboardTab = (typeof TABS)[number]["id"];

/**
 * The dashboard as three short pages instead of one long scroll (journey v2). Each tab is a real page with its own URL,
 * so Back works and a tab can be bookmarked. A locked journal still shows its tab: the page says what opens it.
 */
export function DashboardTabs({ active, journalLocked = false }: { active: DashboardTab; journalLocked?: boolean }) {
  return (
    <nav aria-label="Dashboard pages" className="-mx-1 overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-border px-1">
        {TABS.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id}>
              <Link href={t.href} aria-current={on ? "page" : undefined}
                className={`relative -mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${on ? "border-accent font-semibold text-text-primary" : "border-transparent font-medium text-text-secondary hover:text-text-primary"}`}>
                {t.label}
                {t.id === "journal" && journalLocked && <span className="fx-mono-label text-fx-subtle">LOCKED<span className="sr-only">, opens after your first study session</span></span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
