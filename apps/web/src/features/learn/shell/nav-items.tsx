"use client";
import Link, { useLinkStatus } from "next/link";

export type NavCounts = { reviewDue: number; lessonCode: string | null };
export type NavItem = { id: string; label: string; href: string; d: string; match: (p: string) => boolean };

const eq = (...hrefs: string[]) => (p: string) => hrefs.some((h) => p === h || p.startsWith(`${h}/`));
export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/learn", d: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z", match: (p) => p === "/learn" || p === "/learn/welcome" || p === "/learn/start" },
  { id: "session", label: "Today’s session", href: "/learn/study", d: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2.5M9 2h6", match: eq("/learn/study", "/learn/plan", "/learn/courses", "/learn/guides", "/learn/capstone") },
  { id: "review", label: "Review", href: "/learn/review", d: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4", match: eq("/learn/review") },
  { id: "roadmap", label: "Roadmap", href: "/learn/map", d: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l5.8 5.8M20 4l-5.8 5.8M4 20l5.8-5.8M20 20l-5.8-5.8", match: eq("/learn/map") },
  { id: "journal", label: "Journal", href: "/learn/journal", d: "M5 3h11l3 3v15H5zM9 8h6M9 12h6M9 16h3", match: eq("/learn/journal") },
  { id: "portfolio", label: "Portfolio", href: "/learn/portfolio", d: "M4 8h16v11H4zM9 8V5h6v3M4 13h16", match: eq("/learn/portfolio") },
  { id: "trial", label: "Method trial", href: "/learn/method", d: "M9 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L15 9V3M8 3h8M7 15h10", match: eq("/learn/method") },
];

/**
 * Answers a tap at once (slice E8): while the destination loads, the tapped item gets a pressed wash. Must be rendered
 * INSIDE the Link it reports on (useLinkStatus reads the nearest Link). Decorative; the page change is announced by the page.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" data-pending={pending ? "true" : undefined} className={`pointer-events-none absolute inset-0 rounded-lg bg-accent/10 transition-opacity duration-100 motion-reduce:transition-none ${pending ? "opacity-100" : "opacity-0"}`} />;
}

export const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none"><path d={d} /></svg>
);
export const FEEDBACK_D = "M4 5h16v11H9l-5 4z";
export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const itemClass = (on: boolean) => `fx-item relative flex min-h-11 items-center gap-3 rounded-lg p-2.5 text-sm no-underline ${focusRing} ${on ? "bg-surface-1 font-semibold text-text-primary shadow-[inset_0_0_0_1px_var(--color-neutral-4)]" : "font-medium text-fx-muted hover:text-text-primary"}`;

/**
 * The learner nav list, used by the sidebar (full or rail by CSS) and by the medium drawer (always full).
 * `.fx-full` parts show only in the full look; `.fx-railonly` parts only in the rail; `.fx-label` becomes visually hidden
 * (still the accessible name) in the rail, where a tooltip shows it on hover and focus.
 */
export function NavList({ path, counts, onNavigate }: { path: string; counts: NavCounts; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((it) => {
        const on = it.match(path);
        const badge = it.id === "session" ? counts.lessonCode ?? "" : it.id === "review" && counts.reviewDue > 0 ? `${counts.reviewDue} due` : "";
        const dot = it.id === "review" ? counts.reviewDue > 0 : it.id === "session" ? !!counts.lessonCode : false;
        return (
          <li key={it.id}>
            <Link href={it.href} data-tip={it.label} aria-current={on ? "page" : undefined} onClick={onNavigate} className={itemClass(on)}>
              <LinkPending />
              <Icon d={it.d} />
              <span className="fx-label flex-1">{it.label}</span>
              {badge && <span className="fx-full font-mono text-[0.6875rem] text-accent">{badge}</span>}
              {badge && dot && (
                <span className="fx-railonly">
                  <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-accent" />
                  <span className="sr-only">{badge === counts.lessonCode ? `, lesson ${badge}` : `, ${badge}`}</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
