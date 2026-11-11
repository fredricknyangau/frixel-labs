"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { SignOutButton } from "./sign-out-button";
import { StatusPill } from "./ui/status-pill";
import type { RegistryArea, Me } from "@/lib/types";

export interface ConsoleShellProps {
  user: Me["user"];
  permissions: string[];
  areas: RegistryArea[];
  children: ReactNode;
}

// Fallback registry areas matching ADR-0021 if API is unreachable
const FALLBACK_AREAS: RegistryArea[] = [
  {
    id: "platform",
    name: "Frixel Labs",
    mono: "F",
    stage: "platform",
    summary: "Company-wide: products, team, audit log and your own settings.",
    base_path: "/",
    nav: [
      { key: "home", label: "Home", href: "/", available: true, unavailable_reason: null, badge: null },
      { key: "products", label: "Products", href: "/products", available: true, unavailable_reason: null, badge: null },
      { key: "team", label: "Team & access", href: "/team", available: true, unavailable_reason: null, badge: null },
      { key: "audit", label: "Audit log", href: "/audit", available: true, unavailable_reason: null, badge: null },
      { key: "settings", label: "Settings", href: "/settings", available: true, unavailable_reason: null, badge: null },
    ],
  },
  {
    id: "academy",
    name: "Academy",
    mono: "A",
    stage: "pilot",
    summary: "Learning platform · free pilot",
    base_path: "/academy",
    nav: [
      { key: "overview", label: "Overview", href: "/academy", available: true, unavailable_reason: null, badge: null },
      { key: "requests", label: "Access requests", href: "/academy/requests", available: true, unavailable_reason: null, badge: "pending_requests" },
      { key: "invites", label: "Invites", href: "/academy/invites", available: true, unavailable_reason: null, badge: null },
      { key: "learners", label: "Learners", href: "/academy/learners", available: true, unavailable_reason: null, badge: null },
      { key: "submissions", label: "Submissions", href: "/academy/submissions", available: true, unavailable_reason: null, badge: "submissions_awaiting" },
    ],
  },
  {
    id: "site",
    name: "Website",
    mono: "W",
    stage: "live",
    summary: "frixellabs.com marketing site.",
    base_path: "/site",
    nav: [
      { key: "leads", label: "Leads", href: "/site/leads", available: false, unavailable_reason: "not collecting yet", badge: null },
    ],
  },
  {
    id: "brand",
    name: "Brand",
    mono: "B",
    stage: "live",
    summary: "Brand assets and visual reference.",
    base_path: "/brand",
    nav: [
      { key: "assets", label: "Assets & tokens", href: "/brand", available: true, unavailable_reason: null, badge: null },
    ],
  },
  {
    id: "connect",
    name: "Frixel Connect",
    mono: "C",
    stage: "pre_launch",
    summary: "ISP billing SaaS.",
    base_path: "/connect",
    nav: [
      { key: "overview", label: "Overview", href: "/connect", available: true, unavailable_reason: null, badge: null },
      { key: "tenants", label: "Tenants", href: "/connect/tenants", available: false, unavailable_reason: "after first tenant", badge: null },
      { key: "payments", label: "Payments", href: "/connect/payments", available: false, unavailable_reason: "after first tenant", badge: null },
      { key: "routers", label: "Routers", href: "/connect/routers", available: false, unavailable_reason: "after first tenant", badge: null },
    ],
  },
  {
    id: "kukufiti",
    name: "KukuFiti",
    mono: "K",
    stage: "pre_launch",
    summary: "Broiler farm management app.",
    base_path: "/kukufiti",
    nav: [
      { key: "overview", label: "Overview", href: "/kukufiti", available: true, unavailable_reason: null, badge: null },
      { key: "farms", label: "Farms", href: "/kukufiti/farms", available: false, unavailable_reason: "after first farm", badge: null },
      { key: "flocks", label: "Flocks", href: "/kukufiti/flocks", available: false, unavailable_reason: "after first farm", badge: null },
    ],
  },
];

export function ConsoleShell({
  user,
  areas = [],
  children,
}: ConsoleShellProps) {
  const pathname = usePathname();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  const activeAreas = areas.length > 0 ? areas : FALLBACK_AREAS;

  // Determine current area from pathname
  const currentArea = (() => {
    if (pathname.startsWith("/academy")) {
      return activeAreas.find((a) => a.id === "academy") || activeAreas[0];
    }
    if (pathname.startsWith("/site")) {
      return activeAreas.find((a) => a.id === "site") || activeAreas[0];
    }
    if (pathname.startsWith("/brand")) {
      return activeAreas.find((a) => a.id === "brand") || activeAreas[0];
    }
    if (pathname.startsWith("/connect")) {
      return activeAreas.find((a) => a.id === "connect") || activeAreas[0];
    }
    if (pathname.startsWith("/kukufiti")) {
      return activeAreas.find((a) => a.id === "kukufiti") || activeAreas[0];
    }
    // Platform area for "/", "/products", "/team", "/audit", "/settings"
    return activeAreas.find((a) => a.id === "platform") || activeAreas[0];
  })();

  const isPlatform = currentArea.id === "platform";

  // Derive page label for breadcrumb
  const currentNavItem = currentArea.nav.find(
    (item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href))
  );
  const pageLabel = currentNavItem ? currentNavItem.label : "Console";

  // Close switcher on outside click or escape
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSwitcherOpen(false);
    }
    if (switcherOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [switcherOpen]);

  // Initials for avatar
  const initials = user.displayName
    ? user.displayName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "ST";

  const userRoleText = user.roles.includes("admin")
    ? "admin · MFA verified"
    : "instructor";

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col md:flex-row">
      {/* Skip link */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-black focus:font-medium"
      >
        Skip to content
      </a>

      {/* ============ SIDEBAR (Desktop) ============ */}
      <aside className="hidden md:flex w-[232px] shrink-0 min-h-screen bg-surface-0 border-r border-border-subtle flex-col gap-3.5 p-2.5 box-border relative">
        {/* Product Switcher Button */}
        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen(!switcherOpen)}
            aria-haspopup="listbox"
            aria-expanded={switcherOpen}
            className="w-full flex items-center gap-2.5 p-2 rounded-md bg-[#0F0F0F] border border-border-card hover:border-neutral-4 text-left transition-colors cursor-pointer"
          >
            {isPlatform ? (
              <Image
                src="/icon.svg"
                alt=""
                width={24}
                height={24}
                className="w-6 h-6 rounded-md shrink-0 bg-black"
              />
            ) : (
              <span className="w-6 h-6 rounded-md bg-[#141414] border border-[#2A2A2A] flex items-center justify-center font-mono text-xs font-semibold text-text-primary shrink-0">
                {currentArea.mono}
              </span>
            )}
            <span className="flex flex-col min-w-0 flex-1">
              <span className="font-semibold text-[13.5px] text-text-primary leading-tight truncate">
                {currentArea.name}
              </span>
              <span className="font-mono text-[11px] text-text-meta uppercase tracking-wider leading-tight">
                {currentArea.stage}
              </span>
            </span>
            <svg
              className="w-4 h-4 text-text-meta shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 9l4-4 4 4M8 15l4 4 4-4" />
            </svg>
          </button>

          {/* Switcher Dropdown Listbox */}
          {switcherOpen ? (
            <div
              role="listbox"
              aria-label="Switch product area"
              className="absolute top-[52px] inset-x-0 z-30 p-1.5 bg-[#0F0F0F] border border-border-card rounded-[10px] shadow-2xl flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100"
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-1 m-0">
                Switch area
              </p>
              <div className="flex flex-col gap-0.5">
                {activeAreas.map((area) => (
                  <Link
                    key={area.id}
                    href={area.base_path}
                    onClick={() => setSwitcherOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md hover:bg-surface-1 transition-colors text-left ${
                      area.id === currentArea.id ? "bg-surface-1" : ""
                    }`}
                  >
                    <span className="w-6 h-6 rounded-md bg-[#141414] border border-[#2A2A2A] flex items-center justify-center font-mono text-xs font-semibold text-text-primary shrink-0">
                      {area.mono}
                    </span>
                    <span className="flex-1 font-medium text-[13px] text-text-primary truncate">
                      {area.name}
                    </span>
                    <StatusPill status={area.stage} showDot={false} className="scale-90" />
                  </Link>
                ))}
              </div>
              <p className="px-2.5 py-1.5 m-0 text-[11px] text-text-meta leading-tight border-t border-border-subtle mt-1">
                New products appear here when they are added to the module registry.
              </p>
            </div>
          ) : null}
        </div>

        {/* Contextual Area Navigation */}
        <nav aria-label={currentArea.name} className="flex flex-col gap-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-1 m-0">
            {currentArea.name}
          </p>
          <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
            {currentArea.nav.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              if (!item.available) {
                return (
                  <li key={item.key}>
                    <div
                      aria-disabled="true"
                      className="min-h-[34px] px-2.5 rounded-md flex items-center justify-between text-[13px] text-text-placeholder opacity-60 cursor-not-allowed select-none"
                    >
                      <span>{item.label}</span>
                      {item.unavailable_reason ? (
                        <span className="font-mono text-[10.5px] text-[#6E726A]">
                          {item.unavailable_reason}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              }

              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`min-h-[34px] px-2.5 rounded-md flex items-center justify-between text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-surface-1 text-accent border-l-2 border-accent pl-2"
                        : "text-text-secondary hover:text-text-primary hover:bg-surface-1"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span className="font-mono text-xs px-1.5 py-0.2 rounded bg-surface-2 text-text-secondary">
                        •
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Platform Quick Links (Shown only inside product areas) */}
        {!isPlatform ? (
          <div className="flex flex-col gap-1 border-t border-border-subtle pt-3 mt-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta px-2.5 py-0.5 m-0">
              Platform
            </p>
            <Link
              href="/"
              className={`min-h-[34px] px-2.5 rounded-md flex items-center text-[13px] font-medium transition-colors ${
                pathname === "/"
                  ? "bg-surface-1 text-accent border-l-2 border-accent pl-2"
                  : "text-text-secondary hover:text-text-primary hover:bg-surface-1"
              }`}
            >
              Home
            </Link>
            <Link
              href="/audit"
              className={`min-h-[34px] px-2.5 rounded-md flex items-center text-[13px] font-medium transition-colors ${
                pathname.startsWith("/audit")
                  ? "bg-surface-1 text-accent border-l-2 border-accent pl-2"
                  : "text-text-secondary hover:text-text-primary hover:bg-surface-1"
              }`}
            >
              Audit log
            </Link>
          </div>
        ) : null}

        {/* Sidebar Footer: Signed-in User & Idle Session Warning */}
        <div className="mt-auto border-t border-border-subtle pt-3 px-1.5 pb-1 flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-full bg-surface-1 border border-border flex items-center justify-center font-mono text-[11px] font-medium text-text-primary shrink-0">
              {initials}
            </span>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-[13px] font-medium text-text-primary truncate">
                {user.displayName || user.email}
              </span>
              <span className="font-mono text-[11px] text-text-meta truncate">
                {userRoleText}
              </span>
            </div>
            <SignOutButton />
          </div>
          <p className="font-mono text-[11px] text-text-meta m-0 leading-tight">
            Idle sign-out in 30 min · 12 h max
          </p>
        </div>
      </aside>

      {/* ============ MAIN COLUMN ============ */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Top Bar Header */}
        <header className="min-h-[56px] border-b border-border-subtle px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 bg-canvas sticky top-0 z-20">
          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-sm text-text-secondary"
          >
            <span className="font-medium text-text-secondary">{currentArea.name}</span>
            <span aria-hidden="true" className="text-text-meta">/</span>
            <span className="text-text-primary font-medium">{pageLabel}</span>
          </nav>

          {/* Right Controls: ⌘K trigger & PROD Badge */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                // Dispatch event or trigger ⌘K palette
                window.dispatchEvent(new CustomEvent("open-command-palette"));
              }}
              className="inline-flex items-center justify-between gap-3 min-w-[200px] sm:min-w-[220px] h-8 px-3 rounded-md border border-border bg-surface-0 text-xs text-text-meta hover:text-text-primary hover:border-neutral-4 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="6" />
                  <path d="M20 20l-4.2-4.2" />
                </svg>
                <span>Search or jump to…</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="font-mono text-[10px] bg-surface-1 border border-border px-1 py-0.5 rounded text-text-meta">
                  ⌘
                </kbd>
                <kbd className="font-mono text-[10px] bg-surface-1 border border-border px-1 py-0.5 rounded text-text-meta">
                  K
                </kbd>
              </span>
            </button>

            <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-mono font-medium border border-[#3A4614] bg-[#0C0F03] text-[#C6F115]">
              PROD
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main id="main" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* ============ MOBILE BOTTOM BAR (Below 768px) ============ */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-0 border-t border-border-subtle flex justify-around p-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 transition-colors ${
            pathname === "/" ? "text-text-primary font-medium" : "text-text-meta hover:text-text-secondary"
          }`}
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 11l8-6 8 6v8H4z" />
          </svg>
          <span>Home</span>
        </Link>

        <Link
          href="/academy/requests"
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 transition-colors ${
            pathname.startsWith("/academy/requests")
              ? "text-text-primary font-medium"
              : "text-text-meta hover:text-text-secondary"
          }`}
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
          <span>Queue</span>
        </Link>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
          className="flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 text-text-meta hover:text-text-secondary transition-colors"
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6" />
            <path d="M20 20l-4.2-4.2" />
          </svg>
          <span>Search</span>
        </button>

        <Link
          href="/products"
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[48px] text-[11px] gap-1 transition-colors ${
            pathname.startsWith("/products")
              ? "text-text-primary font-medium"
              : "text-text-meta hover:text-text-secondary"
          }`}
        >
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 7h10v10H7z" />
            <path d="M4 4h4M16 4h4M4 20h4M16 20h4" />
          </svg>
          <span>Products</span>
        </Link>
      </nav>
    </div>
  );
}

