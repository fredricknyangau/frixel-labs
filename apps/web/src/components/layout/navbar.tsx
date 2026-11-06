import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/**
 * Server component. Sticky, hairline-bordered bar. Desktop links show from lg so
 * the bar never wraps; below that the (client) MobileNav takes over.
 */
export function Navbar() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-canvas"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-black/90 pt-[env(safe-area-inset-top)] md:bg-black/70 md:backdrop-blur-xl">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            aria-label={`${siteConfig.name} home`}
            className={`-mx-2 inline-flex min-h-11 items-center rounded-full px-2 ${focusRing}`}
          >
            <Logo />
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:block">
            <ul className="flex items-center gap-8">
              {siteConfig.navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`inline-flex min-h-11 items-center rounded-full px-1 text-sm whitespace-nowrap text-text-secondary transition-colors duration-200 hover:text-text-primary ${focusRing}`}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-3">
            <Button href={siteConfig.contactHref} size="sm" className="max-lg:hidden">
              {siteConfig.ctaLabel}
            </Button>
            <MobileNav items={siteConfig.navItems} ctaHref={siteConfig.contactHref} ctaLabel={siteConfig.ctaLabel} />
          </div>
        </Container>
      </header>
    </>
  );
}
