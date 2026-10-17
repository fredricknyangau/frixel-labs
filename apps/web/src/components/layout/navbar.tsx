import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/container";
import { MobileNav } from "./mobile-nav";

export function Navbar() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:h-[36px] focus:items-center focus:px-4 focus:bg-accent focus:text-canvas focus:font-medium focus:rounded-card focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-canvas transition-colors duration-100 ease-brand"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border bg-canvas">
        <Container className="flex h-[56px] items-center justify-between">
          <div className="flex items-center">
            {/* TODO: Replace text placeholder with official brand mark asset when available */}
            <Link
              href="/"
              className="text-lg font-semibold tracking-tight text-text-primary rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              Frixel
            </Link>
          </div>

          <nav aria-label="Main navigation" className="hidden md:flex md:items-center md:gap-8">
            <ul className="flex items-center gap-8">
              {siteConfig.navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm font-medium text-text-secondary hover:text-text-primary transition-colors duration-100 ease-brand rounded-card px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <MobileNav items={siteConfig.navItems} />
        </Container>
      </header>
    </>
  );
}
