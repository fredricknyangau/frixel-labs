"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { LogoutButton } from "@/features/auth/logout-button";
import { PilotFeedbackCard } from "./feedback-card";

type Props = { name: string; reviewDue: number; lessonCode: string | null };
type Item = { id: string; label: string; href: string; badge: string; d: string; match: (p: string) => boolean };

const eq = (...hrefs: string[]) => (p: string) => hrefs.some((h) => p === h || p.startsWith(`${h}/`));
const itemClass = (on: boolean) => `flex min-h-11 items-center gap-3 rounded-lg p-2.5 text-sm no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${on ? "bg-surface-1 font-semibold text-text-primary shadow-[inset_0_0_0_1px_var(--color-neutral-4)]" : "font-medium text-[#B5B5B5] hover:text-text-primary"}`;
const eyebrow = "px-2.5 pb-2 font-mono text-[0.6875rem] tracking-[0.12em] text-[#8A8A8A]";

/**
 * The learner shell (Sidebar board). Desktop (>= 900px): a sticky 248px column. Narrower: a top bar with a Menu
 * disclosure button (aria-expanded / aria-controls). The nav list is rendered once per layout so the active item
 * is `aria-current="page"` in whichever layout is visible; the other layout is `hidden` (display: none), so it is
 * not in the accessibility tree and not focusable.
 */
export function SidebarNav({ name, reviewDue, lessonCode }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(path);
  const button = useRef<HTMLButtonElement>(null);
  if (seen !== path) { setSeen(path); if (open) setOpen(false); } // close the menu on navigation

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const items: Item[] = [
    { id: "dashboard", label: "Dashboard", href: "/learn", badge: "", d: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z", match: (p) => p === "/learn" || p === "/learn/welcome" || p === "/learn/start" },
    { id: "session", label: "Today’s session", href: "/learn/study", badge: lessonCode ?? "", d: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2.5M9 2h6", match: eq("/learn/study", "/learn/plan", "/learn/courses", "/learn/guides", "/learn/capstone") },
    { id: "review", label: "Review", href: "/learn/review", badge: reviewDue > 0 ? `${reviewDue} due` : "", d: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4", match: eq("/learn/review") },
    { id: "roadmap", label: "Roadmap", href: "/learn/map", badge: "", d: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l5.8 5.8M20 4l-5.8 5.8M4 20l5.8-5.8M20 20l-5.8-5.8", match: eq("/learn/map") },
    { id: "journal", label: "Journal", href: "/learn/journal", badge: "", d: "M5 3h11l3 3v15H5zM9 8h6M9 12h6M9 16h3", match: eq("/learn/journal") },
    { id: "trial", label: "Method trial", href: "/learn/method", badge: "", d: "M9 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L15 9V3M8 3h8M7 15h10", match: eq("/learn/method") },
  ];

  const list = (idSuffix: string) => items.map((it) => {
    const on = it.match(path);
    return (
      <li key={`${it.id}${idSuffix}`}>
        <Link href={it.href} aria-current={on ? "page" : undefined} className={itemClass(on)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={it.d} /></svg>
          <span className="flex-1">{it.label}</span>
          {it.badge && <span className="font-mono text-[0.6875rem] text-accent">{it.badge}</span>}
        </Link>
      </li>
    );
  });

  const lockup = (
    <>
      <Logo className="h-5" />
      <span className="border-l border-border pl-2 text-sm font-semibold">Academy</span>
    </>
  );
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

  return (
    <>
      {/* Compact: phones and narrow windows */}
      <header className="border-b border-border bg-[#050505] pt-[env(safe-area-inset-top)] min-[900px]:hidden" data-learner-header>
        <div className="gutter flex items-center justify-between gap-3 py-2.5">
          <Link href="/learn" aria-label="Frixel Academy home" className="-mx-2 inline-flex min-h-11 items-center gap-2 px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{lockup}</Link>
          <button ref={button} type="button" aria-expanded={open} aria-controls="fx-nav-compact" onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-neutral-4 px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
            {open ? "Close" : "Menu"}
          </button>
        </div>
        <div id="fx-nav-compact" hidden={!open} className="gutter pb-4">
          <nav aria-label="Academy"><ul className="flex flex-col gap-0.5">{list("-c")}</ul></nav>
          <div className="mt-4 flex items-center gap-2.5 border-t border-border pt-3">
            <span aria-hidden="true" className="inline-flex size-8 flex-none items-center justify-center rounded-full border border-border bg-surface-1 text-xs font-semibold">{initials}</span>
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium">{name}</span>
            <LogoutButton label="Sign out" className="inline-flex min-h-11 items-center rounded-md border border-neutral-4 px-3 text-[0.8125rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Sign out</LogoutButton>
          </div>
          <div className="mt-3"><PilotFeedbackCard /></div>
        </div>
      </header>

      {/* Full: desktop */}
      <aside className="sticky top-0 hidden h-screen w-[248px] flex-none flex-col gap-6 overflow-y-auto border-r border-border bg-[#050505] px-3.5 py-[18px] min-[900px]:flex">
        <Link href="/learn" aria-label="Frixel Academy home" className="flex min-h-9 items-center gap-2 px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{lockup}</Link>
        <nav aria-label="Academy">
          <p className={eyebrow}>LEARN</p>
          <ul className="flex flex-col gap-0.5">{list("-d")}</ul>
        </nav>
        <div>
          <p className={eyebrow}>COMING LATER</p>
          <div className="flex items-center gap-3 p-2.5 text-sm text-[#8A8A8A]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
            <span className="flex-1">Study partner</span>
            <span className="rounded border border-neutral-4 px-1.5 py-px font-mono text-[0.625rem]">PLANNED</span>
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-3.5">
          <PilotFeedbackCard />
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <span aria-hidden="true" className="inline-flex size-8 flex-none items-center justify-center rounded-full border border-border bg-surface-1 text-xs font-semibold">{initials}</span>
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium">{name}</span>
            <LogoutButton label="Sign out" className="inline-flex size-11 items-center justify-center rounded-md text-[#A3A3A3] hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></svg>
            </LogoutButton>
          </div>
        </div>
      </aside>
    </>
  );
}
