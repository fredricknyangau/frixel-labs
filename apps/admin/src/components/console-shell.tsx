"use client";

import { useState, useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { SignOutButton } from "./sign-out-button";
import { StatusPill } from "./ui/status-pill";
import { CommandPalette } from "./command-palette";
import type { RegistryArea, Me, BadgeKey } from "@/lib/types";
import { areaHref } from "@/lib/registry";

export interface ConsoleShellProps {
  user: Me["user"];
  permissions: string[];
  areas: RegistryArea[];
  badges?: Partial<Record<BadgeKey, number | null>>;
  envLabel?: string;
  children: ReactNode;
}

const UNAVAILABLE_AREAS: RegistryArea[] = [
  {
    id: "platform",
    name: "Frixel Labs",
    mono: "F",
    stage: "platform",
    summary: "Registry unavailable.",
    base_path: "/",
    nav: [{ key: "home", label: "Home", href: "/", available: true, unavailable_reason: null, badge: null }],
  },
];

const IDLE_WARN_MS = 27 * 60 * 1000;
const SIDEBAR_STORAGE_KEY = "fx-admin-sidebar";

function isNavActive(href: string, pathname: string, areaBasePath: string): boolean {
  if (href === "/" || href === areaBasePath) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Crisp 18px outline icon matching Learners' nav-items.tsx craft. */
function NavIcon({ path, className = "size-[18px] shrink-0" }: { path: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const ICON_BY_KEY: Record<string, string> = {
  home: "M4 11l8-6 8 6v8H4z",
  overview: "M4 13h6V4H4v9zm10 7h6v-9h-6v9zM4 20h6v-5H4v5zm10-16v5h6V4h-6z",
  requests: "M4 7h16M4 12h16M4 17h10",
  invites: "M4 6h16v12H4zM4 7l8 6 8-6",
  learners: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 20a8 8 0 0 1 16 0",
  courses: "M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 0-3 3V5zM18 5h2v14h-2",
  submissions: "M9 12l2 2 4-4M5 4h14v16H5z",
  capstones: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z",
  content: "M7 4h10l3 3v13H7zM14 4v4h4M10 12h7M10 16h5",
  learning: "M4 18l5-5 4 4 7-8",
  feedback: "M4 5h16v11H8l-4 4V5z",
  portfolios: "M4 7h16v12H4zM9 7V5h6v2",
  people: "M15 11a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0zM3 20a7 7 0 0 1 14 0M17 8a3 3 0 0 1 0 6M21 20a5 5 0 0 0-3-4.6",
  team: "M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z",
  audit: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h4",
  messages: "M4 6h16v12H4zM4 8l8 5 8-5",
  products: "M7 7h10v10H7zM4 4h4M16 4h4M4 20h4M16 20h4",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  leads: "M4 6h16M4 12h12M4 18h8",
};

function iconFor(key: string): string {
  return ICON_BY_KEY[key] ?? "M6 12h12M12 6v12";
}

function AvatarMenu({ user, roleText, initials }: { user: Me["user"]; roleText: string; initials: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-10 items-center justify-center rounded-full transition-colors hover:bg-surface-1 cursor-pointer"
      >
        <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-surface-1 font-mono text-xs font-medium text-text-primary">
          {initials}
        </span>
      </button>
      <div
        id={menuId}
        hidden={!open}
        className="absolute right-0 top-full z-50 mt-1.5 w-60 rounded-[var(--radius-card)] border border-border bg-surface-1 p-2 shadow-2xl"
      >
        <div className="border-b border-border-subtle px-3 py-2 mb-1">
          <p className="m-0 truncate text-sm font-medium text-text-primary">{user.displayName || user.email}</p>
          <p className="m-0 truncate font-mono text-[11px] text-text-meta">{roleText}</p>
        </div>
        <Link
          href="/settings"
          onClick={() => setOpen(false)}
          className="flex min-h-10 w-full items-center rounded-md px-3 text-sm text-text-secondary hover:bg-surface-2 hover:text-text-primary transition-colors"
        >
          Settings &amp; sessions
        </Link>
        <div className="mt-1 flex items-center justify-between border-t border-border-subtle px-3 pt-2 pb-1">
          <span className="font-mono text-[10.5px] text-text-meta">30m idle · 12h max</span>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

export function ConsoleShell({
  user,
  areas = [],
  badges = {},
  envLabel = "PROD",
  children,
}: ConsoleShellProps) {
  const pathname = usePathname();
  const [sidebar, setSidebar] = useState<"full" | "collapsed">(() => {
    if (typeof window === "undefined") return "full";
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed" ? "collapsed" : "full";
  });
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [idleWarning, setIdleWarning] = useState(false);
  const isMac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent),
    () => true,
  );
  const switcherRef = useRef<HTMLDivElement>(null);

  // Live idle-session warning 3 minutes before the 30-minute idle timeout.
  useEffect(() => {
    let timer = window.setTimeout(() => setIdleWarning(true), IDLE_WARN_MS);
    const bump = () => {
      setIdleWarning((prev) => (prev ? prev : false));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdleWarning(true), IDLE_WARN_MS);
    };
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, []);

  async function keepSessionAlive() {
    await fetch("/api/v1/auth/me", { credentials: "same-origin", cache: "no-store" }).catch(() => null);
    setIdleWarning(false);
  }

  function toggleSidebar() {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileMenuOpen((o) => !o);
      return;
    }
    setSidebar((prev) => {
      const next = prev === "full" ? "collapsed" : "full";
      try { window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next); } catch { /* ignore */ }
      return next;
    });
  }

  const activeAreas = areas.length > 0 ? areas : UNAVAILABLE_AREAS;

  const currentArea = (() => {
    if (pathname.startsWith("/academy")) return activeAreas.find((a) => a.id === "academy") || activeAreas[0];
    if (pathname.startsWith("/site")) return activeAreas.find((a) => a.id === "site") || activeAreas[0];
    if (pathname.startsWith("/brand")) return activeAreas.find((a) => a.id === "brand") || activeAreas[0];
    if (pathname.startsWith("/connect")) return activeAreas.find((a) => a.id === "connect") || activeAreas[0];
    if (pathname.startsWith("/kukufiti")) return activeAreas.find((a) => a.id === "kukufiti") || activeAreas[0];
    return activeAreas.find((a) => a.id === "platform") || activeAreas[0];
  })();

  const isPlatform = currentArea.id === "platform";
  const platformLinks = (activeAreas.find((a) => a.id === "platform")?.nav ?? []).filter(
    (item) => item.available && (item.key === "home" || item.key === "audit"),
  );

  const currentNavItem = [...currentArea.nav]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => isNavActive(item.href, pathname, currentArea.base_path));
  const pageLabel = currentNavItem ? currentNavItem.label : "Console";
  const areaRootHref = areaHref(currentArea) ?? "/";

  const envBadgeClass =
    envLabel.toUpperCase() === "PROD"
      ? "border-accent/40 bg-surface-1 text-accent"
      : envLabel.toUpperCase() === "STAGING"
        ? "border-warning/40 bg-surface-1 text-warning"
        : "border-info/40 bg-surface-1 text-info";

  const canRequests = activeAreas.some((a) => a.nav.some((n) => n.href === "/academy/requests" && n.available));
  const mobileSecondLink = canRequests
    ? { href: "/academy/requests", label: "Queue", active: pathname.startsWith("/academy/requests") }
    : { href: "/academy/courses", label: "Courses", active: pathname.startsWith("/academy/courses") };

  // Close product switcher on outside click or escape
  useEffect(() => {
    if (!switcherOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) setSwitcherOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSwitcherOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [switcherOpen]);

  const initials = user.displayName
    ? user.displayName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "ST";

  const userRoleText = user.roles.includes("admin") ? "admin · MFA verified" : "instructor · MFA verified";

  return (
    <div data-console-root data-sidebar={sidebar} className="fx-shell min-h-dvh bg-canvas text-text-primary">
      <CommandPalette areas={activeAreas} />

      {/* Skip link */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-black focus:font-medium"
      >
        Skip to content
      </a>

      {/* ============ FIXED FULL-WIDTH APP BAR (Matches Learners AppBar) ============ */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-border bg-chrome pt-[env(safe-area-inset-top)]">
        <div className="flex h-[var(--app-bar-h)] items-center gap-2 px-2.5 sm:px-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebar === "full" ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebar === "full"}
            className="inline-flex size-10 flex-none items-center justify-center rounded-md text-text-secondary hover:bg-surface-1 hover:text-text-primary transition-colors cursor-pointer"
          >
            <NavIcon path="M4 7h16M4 12h16M4 17h16" className="size-5" />
          </button>

          <Link href="/" className="inline-flex min-h-10 flex-none items-center gap-2 rounded-md px-1.5 hover:opacity-90 transition-opacity">
            <Image src="/icon.svg" alt="" width={22} height={22} className="size-[22px] rounded bg-black" />
            <span className="hidden text-sm font-semibold tracking-tight min-[420px]:inline">Frixel</span>
            <span className="hidden border-l border-border pl-2 text-sm font-medium text-text-secondary min-[480px]:inline">Admin</span>
          </Link>

          {/* Clickable Breadcrumb */}
          <nav aria-label="Breadcrumb" className="hidden md:flex min-w-0 flex-1 items-center gap-2 px-3 text-sm text-text-secondary">
            <Link href={areaRootHref} className="truncate font-medium text-text-secondary hover:text-text-primary transition-colors">
              {currentArea.name}
            </Link>
            <span aria-hidden="true" className="text-text-meta">/</span>
            {currentNavItem && currentNavItem.href !== pathname ? (
              <Link href={currentNavItem.href} className="truncate font-medium text-text-primary hover:underline underline-offset-4">
                {pageLabel}
              </Link>
            ) : (
              <span className="truncate font-medium text-text-primary">{pageLabel}</span>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
              className="inline-flex items-center justify-between gap-2.5 h-9 px-2.5 sm:min-w-[210px] sm:px-3 rounded-md border border-border bg-surface-0 text-xs text-text-meta hover:text-text-primary hover:border-neutral-4 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <NavIcon path="M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM20 20l-4.2-4.2" className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Search or jump to…</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <kbd className="font-mono text-[10px] bg-surface-1 border border-border px-1 py-0.5 rounded text-text-meta">
                  {isMac ? "⌘" : "Ctrl"}
                </kbd>
                <kbd className="font-mono text-[10px] bg-surface-1 border border-border px-1 py-0.5 rounded text-text-meta">
                  K
                </kbd>
              </span>
            </button>

            <span className={`inline-flex items-center h-[22px] px-2 rounded-full text-[11px] font-mono font-medium border ${envBadgeClass}`}>
              {envLabel}
            </span>

            <AvatarMenu user={user} roleText={userRoleText} initials={initials} />
          </div>
        </div>
      </header>

      {/* ============ FIXED COLLAPSIBLE SIDEBAR (Full 248px ↔ Rail 72px) ============ */}
      <aside id="fx-sidebar" aria-label="Sidebar" className="fx-side">
        {/* Product Area Switcher */}
        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={switcherOpen}
            data-tip={`Switch area (${currentArea.name})`}
            className="fx-item w-full min-h-10 flex items-center gap-2.5 px-2 rounded-lg bg-surface-0 border border-border-card hover:border-neutral-4 text-left transition-colors cursor-pointer"
          >
            <span className="size-6 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-semibold text-text-primary shrink-0">
              {currentArea.mono}
            </span>
            <span className="fx-full flex flex-col min-w-0 flex-1">
              <span className="font-semibold text-[13px] text-text-primary leading-tight truncate">{currentArea.name}</span>
              <span className="font-mono text-[10.5px] text-text-meta uppercase tracking-wider leading-tight">{currentArea.stage}</span>
            </span>
            <NavIcon path="M8 9l4-4 4 4M8 15l4 4 4-4" className="fx-full size-4 text-text-meta shrink-0" />
          </button>

          {switcherOpen ? (
            <div
              role="listbox"
              aria-label="Switch product area"
              className="absolute top-[48px] left-0 z-50 w-[224px] p-1.5 bg-surface-0 border border-border rounded-[var(--radius-card)] shadow-2xl flex flex-col gap-1"
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-1 m-0">Switch area</p>
              <div className="flex flex-col gap-0.5">
                {activeAreas
                  .map((area) => ({ area, href: areaHref(area) }))
                  .filter((a): a is { area: RegistryArea; href: string } => a.href !== null)
                  .map(({ area, href }) => (
                    <Link
                      key={area.id}
                      href={href}
                      onClick={() => setSwitcherOpen(false)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md hover:bg-surface-1 transition-colors text-left ${
                        area.id === currentArea.id ? "bg-surface-1" : ""
                      }`}
                    >
                      <span className="size-6 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-semibold text-text-primary shrink-0">
                        {area.mono}
                      </span>
                      <span className="flex-1 font-medium text-[13px] text-text-primary truncate">{area.name}</span>
                      <StatusPill status={area.stage} showDot={false} className="scale-90" />
                    </Link>
                  ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Area Navigation */}
        <nav aria-label={currentArea.name} className="flex flex-col gap-1">
          <p className="fx-full font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-1 m-0">
            {currentArea.name}
          </p>
          <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
            {currentArea.nav.map((item) => {
              const isActive = isNavActive(item.href, pathname, currentArea.base_path);
              if (!item.available) {
                return (
                  <li key={item.key}>
                    <div
                      aria-disabled="true"
                      data-tip={`${item.label} (${item.unavailable_reason ?? "unavailable"})`}
                      className="fx-item min-h-10 px-2.5 rounded-lg flex items-center gap-2.5 text-[13px] text-text-placeholder opacity-55 cursor-not-allowed select-none"
                    >
                      <NavIcon path={iconFor(item.key)} />
                      <span className="fx-label flex-1 truncate">{item.label}</span>
                    </div>
                  </li>
                );
              }
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    data-tip={item.label}
                    className={`fx-item min-h-10 px-2.5 rounded-lg flex items-center gap-2.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-surface-1 text-accent"
                        : "text-text-secondary hover:text-text-primary hover:bg-surface-1"
                    }`}
                  >
                    <NavIcon path={iconFor(item.key)} />
                    <span className="fx-label flex-1 truncate">{item.label}</span>
                    {item.badge && (badges[item.badge] ?? 0) > 0 ? (
                      <span
                        className="fx-full font-mono text-[11px] px-1.5 rounded bg-surface-2 text-text-secondary"
                        aria-label={`${badges[item.badge]} waiting`}
                      >
                        {badges[item.badge]}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Platform Quick Links when inside a Product Area */}
        {!isPlatform && platformLinks.length > 0 ? (
          <div className="flex flex-col gap-1 border-t border-border-subtle pt-3 mt-1">
            <p className="fx-full font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-0.5 m-0">Platform</p>
            {platformLinks.map((item) => {
              const active = isNavActive(item.href, pathname, "/");
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  data-tip={item.label}
                  className={`fx-item min-h-10 px-2.5 rounded-lg flex items-center gap-2.5 text-[13px] font-medium transition-colors ${
                    active ? "bg-surface-1 text-accent" : "text-text-secondary hover:text-text-primary hover:bg-surface-1"
                  }`}
                >
                  <NavIcon path={iconFor(item.key)} />
                  <span className="fx-label flex-1 truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </aside>

      {/* ============ SINGLE-WINDOW BODY SCROLL (.fx-body) ============ */}
      <div className="fx-body flex flex-col">
        {idleWarning ? (
          <div role="status" className="border-b border-warning/40 bg-surface-1 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-warning">
            <span>You&apos;ve been idle for 27 minutes. Your session will sign out automatically in 3 minutes.</span>
            <button
              type="button"
              onClick={keepSessionAlive}
              className="rounded border border-warning/50 px-2.5 py-1 font-medium text-text-primary hover:bg-surface-2 cursor-pointer"
            >
              Stay signed in
            </button>
          </div>
        ) : null}

        <main id="main" className="flex-1 w-full max-w-[1160px] mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8 admin-fade-in">
          {children}
        </main>
      </div>

      {/* ============ MOBILE BOTTOM BAR (Below 768px) ============ */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-chrome border-t border-border flex justify-around p-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 transition-colors ${
            pathname === "/" ? "text-accent font-medium" : "text-text-meta hover:text-text-secondary"
          }`}
        >
          <NavIcon path={ICON_BY_KEY.home} className="size-5" />
          <span>Home</span>
        </Link>

        <Link
          href={mobileSecondLink.href}
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 transition-colors ${
            mobileSecondLink.active ? "text-accent font-medium" : "text-text-meta hover:text-text-secondary"
          }`}
        >
          <NavIcon path={ICON_BY_KEY.requests} className="size-5" />
          <span>{mobileSecondLink.label}</span>
        </Link>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
          className="flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 text-text-meta hover:text-text-secondary transition-colors"
        >
          <NavIcon path="M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM20 20l-4.2-4.2" className="size-5" />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-expanded={mobileMenuOpen}
          className="flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 text-text-meta hover:text-text-secondary transition-colors"
        >
          <NavIcon path="M4 6h16M4 12h16M4 18h16" className="size-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* ============ MOBILE / TABLET DRAWER (Below 1024px) ============ */}
      {mobileMenuOpen ? (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <aside
            aria-label="Navigation menu"
            className="admin-drawer-in relative z-10 flex w-[280px] max-w-[85vw] flex-col gap-4 overflow-y-auto border-r border-border bg-chrome p-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-text-meta">Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="inline-flex size-9 items-center justify-center rounded-md border border-border text-text-secondary hover:text-text-primary cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <p className="m-0 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta">Areas</p>
              {activeAreas
                .map((area) => ({ area, href: areaHref(area) }))
                .filter((a): a is { area: RegistryArea; href: string } => a.href !== null)
                .map(({ area, href }) => (
                  <Link
                    key={area.id}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm ${
                      area.id === currentArea.id ? "bg-surface-1 text-accent font-medium" : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                    }`}
                  >
                    <span>{area.name}</span>
                    <StatusPill status={area.stage} showDot={false} className="scale-90" />
                  </Link>
                ))}
            </div>
            <div className="flex flex-col gap-1 border-t border-border-subtle pt-3">
              <p className="m-0 px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta">{currentArea.name}</p>
              {currentArea.nav
                .filter((item) => item.available)
                .map((item) => {
                  const active = isNavActive(item.href, pathname, currentArea.base_path);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
                        active ? "bg-surface-1 text-accent font-medium" : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                      }`}
                    >
                      <NavIcon path={iconFor(item.key)} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
            </div>
            <div className="mt-auto border-t border-border-subtle pt-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-medium text-text-primary">{user.displayName || user.email}</p>
                <p className="m-0 truncate font-mono text-[11px] text-text-meta">{userRoleText}</p>
              </div>
              <SignOutButton />
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
