"use client";
import Link, { useLinkStatus } from "next/link";

/** `locks`: nav item id -> short label for a tool that has not opened yet (journey v2), e.g. "LOCKED" or "2 MORE SESSIONS". */
export type NavCounts = { reviewDue: number; lessonCode: string | null; locks?: Partial<Record<"journal" | "review" | "trial", string>> };
export type NavItem = { id: string; label: string; href: string; d: string; match: (p: string) => boolean };
export type NavGroup = { id: "today" | "path" | "review" | "me"; label: string; /** Short name on the compact bottom nav. */ short: string; d: string; href: string; /** Highlights for every page that belongs to the group (a lesson highlights Path). */ match: (p: string) => boolean; items: NavItem[] };

const eq = (...hrefs: string[]) => (p: string) => hrefs.some((h) => p === h || p.startsWith(`${h}/`));
const NEVER = () => false;
const ICON = {
  dashboard: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z", session: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2.5M9 2h6", own: "M12 5v14M5 12h14",
  roadmap: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l5.8 5.8M20 4l-5.8 5.8M4 20l5.8-5.8M20 20l-5.8-5.8", review: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4",
  journal: "M5 3h11l3 3v15H5zM9 8h6M9 12h6M9 16h3", portfolio: "M4 8h16v11H4zM9 8V5h6v3M4 13h16", trial: "M9 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L15 9V3M8 3h8M7 15h10",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0", feedback: "M4 5h16v11H9l-5 4z", me: "M5 12h.01M12 12h.01M19 12h.01",
};

/**
 * The learner journey in four areas (slice E8): Today (what to do now), Path (the roadmap, courses, lessons, guides, capstone),
 * Review (spaced review) and Me (journal, portfolio, method trial, profile, feedback, sign out). The desktop sidebar shows the
 * groups with headings; the compact bottom nav shows one tab per group (Me opens a sheet).
 */
export const NAV_GROUPS: NavGroup[] = [
  { id: "today", label: "Today", short: "Today", d: ICON.dashboard, href: "/learn", match: (p) => p === "/learn" || eq("/learn/welcome", "/learn/start", "/learn/study", "/learn/plan", "/learn/session", "/learn/progress")(p), items: [
    { id: "dashboard", label: "Dashboard", href: "/learn", d: ICON.dashboard, match: (p) => p === "/learn" || p === "/learn/welcome" || p === "/learn/start" || p === "/learn/progress" },
    { id: "session", label: "Today’s session", href: "/learn/study", d: ICON.session, match: eq("/learn/study", "/learn/plan") },
    { id: "own", label: "Start my own session", href: "/learn/session/new", d: ICON.own, match: eq("/learn/session") },
  ] },
  { id: "path", label: "Path", short: "Path", d: ICON.roadmap, href: "/learn/map", match: eq("/learn/map", "/learn/courses", "/learn/guides", "/learn/capstone"), items: [
    { id: "roadmap", label: "Roadmap", href: "/learn/map", d: ICON.roadmap, match: eq("/learn/map", "/learn/courses", "/learn/guides", "/learn/capstone") },
  ] },
  { id: "review", label: "Review", short: "Review", d: ICON.review, href: "/learn/review", match: eq("/learn/review"), items: [
    { id: "review", label: "Review", href: "/learn/review", d: ICON.review, match: eq("/learn/review") },
  ] },
  { id: "me", label: "Me", short: "Me", d: ICON.me, href: "/learn/profile", match: eq("/learn/journal", "/learn/portfolio", "/learn/method", "/learn/profile"), items: [
    { id: "journal", label: "Journal", href: "/learn/journal", d: ICON.journal, match: eq("/learn/journal") },
    { id: "portfolio", label: "Portfolio", href: "/learn/portfolio", d: ICON.portfolio, match: eq("/learn/portfolio") },
    { id: "trial", label: "Method trial", href: "/learn/method", d: ICON.trial, match: eq("/learn/method") },
    { id: "profile", label: "Profile", href: "/learn/profile", d: ICON.profile, match: eq("/learn/profile") },
    { id: "feedback", label: "Your feedback", href: "/learn/profile#data", d: ICON.feedback, match: NEVER },
  ] },
];
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
export const ME_ICON = ICON.me;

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
    <div className="flex flex-col gap-4">
      {NAV_GROUPS.map((g) => (
        <section key={g.id} aria-labelledby={`nav-g-${g.id}`}>
          <h2 id={`nav-g-${g.id}`} className="fx-full px-2.5 pb-1.5 font-mono text-[0.6875rem] font-normal tracking-[0.12em] text-fx-subtle">{g.label.toUpperCase()}</h2>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((it) => {
              const on = it.match(path);
              const lock = counts.locks?.[it.id as "journal" | "review" | "trial"];
              const badge = lock ? "" : it.id === "session" ? counts.lessonCode ?? "" : it.id === "review" && counts.reviewDue > 0 ? `${counts.reviewDue} due` : "";
              const dot = it.id === "review" ? counts.reviewDue > 0 : it.id === "session" ? !!counts.lessonCode : false;
              return (
                <li key={it.id}>
                  <Link href={it.href} data-tip={it.label} aria-current={on ? "page" : undefined} onClick={onNavigate} className={itemClass(on)}>
                    <LinkPending />
                    <Icon d={it.d} />
                    <span className="fx-label flex-1">{it.label}</span>
                    {badge && <span className="fx-full font-mono text-[0.6875rem] text-accent">{badge}</span>}
                    {lock && <span className="fx-full font-mono text-[0.625rem] tracking-[0.06em] text-fx-subtle">{lock}</span>}
                    {lock && <span className="sr-only">, opens later: {lock.toLowerCase()}</span>}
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
        </section>
      ))}
    </div>
  );
}
