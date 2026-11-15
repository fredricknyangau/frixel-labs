"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { LogoutButton } from "@/features/auth/logout-button";
import { focusRing, Icon } from "./nav-items";
import { useShell } from "./shell-context";
import { TimerChip } from "./timer-chip";
import { titleFor } from "./titles";
import { routes } from "@/lib/routes";

function AvatarMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onFocus = (e: FocusEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey); document.addEventListener("pointerdown", onDown); document.addEventListener("focusin", onFocus);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); document.removeEventListener("focusin", onFocus); };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} aria-label="Account menu" onClick={() => setOpen((o) => !o)} className={`inline-flex size-11 items-center justify-center rounded-full ${focusRing}`}>
        <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-surface-1"><Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" /></span>
      </button>
      <div id={id} hidden={!open} className="absolute right-0 top-full z-50 mt-1 w-56 rounded-lg border border-border bg-surface-1 p-2 shadow-lg">
        <p className="truncate px-3 py-2 text-[0.8125rem] font-medium">{name}</p>
        <Link href={routes.profileHref()} onClick={() => setOpen(false)} className={`flex min-h-11 w-full items-center rounded px-3 text-sm hover:bg-surface-2 ${focusRing}`}>Profile</Link>
        <LogoutButton label="Sign out" className={`flex min-h-11 w-full items-center rounded px-3 text-sm hover:bg-surface-2 ${focusRing}`}>Sign out</LogoutButton>
      </div>
    </div>
  );
}

/** The one sticky bar of the learner app: opaque, fixed at the top at every size, never hides on scroll. */
export function AppBar({ name, onToggleSidebar, sidebarExpanded, isExpandedViewport, hideNavToggle = false }: { name: string; onToggleSidebar: () => void; sidebarExpanded: boolean; isExpandedViewport: boolean; hideNavToggle?: boolean }) {
  const path = usePathname();
  const { session } = useShell();
  const title = session ? `${session.code ?? "Session"} · ${session.step}` : titleFor(path);
  const label = sidebarExpanded ? "Collapse sidebar" : "Expand sidebar";
  return (
    <header data-learner-header className="fixed inset-x-0 top-0 z-40 border-b border-border bg-chrome pt-[env(safe-area-inset-top)]">
      <div className="flex h-[var(--app-bar-h)] items-center gap-1 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] medium:gap-2 medium:px-3">
        <button type="button" onClick={onToggleSidebar} aria-label={label} aria-expanded={sidebarExpanded} aria-controls={isExpandedViewport ? "fx-sidebar" : "fx-drawer"}
          className={`hidden size-11 flex-none items-center justify-center rounded-md text-text-secondary hover:text-text-primary ${hideNavToggle ? "" : "medium:inline-flex"} ${focusRing}`}>
          <Icon d="M4 7h16M4 12h16M4 17h16" />
        </button>
        <Link href={routes.learnHref()} aria-label="Frixel Academy home" className={`-mx-1 inline-flex min-h-11 flex-none items-center gap-2 px-2 ${focusRing}`}>
          <Logo className="h-5" />
          <span className="hidden border-l border-border pl-2 text-sm font-semibold min-[480px]:inline">Academy</span>
        </Link>
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium text-text-primary medium:px-3" data-testid="app-bar-title">{title}</p>
        {/* The reader's read-aloud controls portal in here while a lesson is open (reader/paged.tsx). */}
        <div id="app-bar-reader-slot" className="flex flex-none items-center gap-1" />
        <TimerChip />
        <AvatarMenu name={name} />
      </div>
    </header>
  );
}
