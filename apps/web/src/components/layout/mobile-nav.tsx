"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { type NavItem } from "@/config/site";
import { Button } from "@/components/ui/button";

interface MobileNavProps {
  items: readonly NavItem[];
  ctaHref: string;
  ctaLabel: string;
}

/**
 * Disclosure menu for < lg. Behaviour kept from the previous implementation:
 * Escape closes and returns focus to the toggle; aria-expanded/controls/label.
 */
export function MobileNav({ items, ctaHref, ctaLabel }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Close if the viewport grows into the desktop layout while open.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setIsOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const close = () => setIsOpen(false);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="grid size-11 place-items-center rounded-full border border-border text-text-primary transition-colors duration-200 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        aria-expanded={isOpen}
        aria-controls="mobile-nav-panel"
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
      >
        <svg className="size-5" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
          {isOpen ? (
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          )}
        </svg>
      </button>

      {isOpen && (
        <div
          id="mobile-nav-panel"
          className="gutter absolute inset-x-0 top-full max-h-[calc(100svh-4rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain border-b border-border/60 bg-black pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <nav aria-label="Mobile navigation">
            <ul>
              {items.map((item) => (
                <li key={item.href} className="border-b border-border/60">
                  <Link
                    href={item.href}
                    onClick={close}
                    className="flex min-h-12 items-center text-base text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Button href={ctaHref} size="lg" onClick={close} className="mt-5 w-full">
            {ctaLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
