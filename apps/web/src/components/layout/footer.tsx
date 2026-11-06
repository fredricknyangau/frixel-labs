import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/container";
import { Logo } from "./logo";

const linkClass =
  "inline-flex min-h-11 items-center rounded-full text-sm text-text-secondary transition-colors duration-200 hover:text-text-primary focus-visible:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border/60 pb-[env(safe-area-inset-bottom)]">
      <Container ruled>
        <div className="grid gap-10 px-4 py-12 sm:px-6 md:grid-cols-12 md:py-16 lg:px-10">
          <div className="md:col-span-12 lg:col-span-4">
            <Logo />
            <p className="mt-5 max-w-sm text-base leading-relaxed text-text-secondary text-pretty">
              {siteConfig.tagline}
            </p>
          </div>
          {siteConfig.footerGroups.map((group) => (
            <nav key={group.title} aria-label={`${group.title} links`} className="md:col-span-3 lg:col-span-2">
              <p className="eyebrow mb-3">{group.title}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.title}>
                    {link.href.startsWith("mailto:") ? (
                      <a href={link.href} className={linkClass}>
                        {link.title}
                      </a>
                    ) : (
                      <Link href={link.href} className={linkClass}>
                        {link.title}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-border/60 px-4 py-5 font-mono text-xs text-text-secondary sm:px-6 lg:px-10">
          © {currentYear} {siteConfig.name}
        </div>
      </Container>
    </footer>
  );
}
