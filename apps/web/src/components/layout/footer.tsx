import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/container";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-border bg-canvas py-12">
      <Container className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-sm font-semibold tracking-tight text-text-primary">
            {siteConfig.name}
          </span>
          <p className="mt-1 text-xs text-text-secondary">
            &copy; {currentYear} {siteConfig.name}.
          </p>
        </div>

        <nav aria-label="Footer navigation">
          <ul className="flex items-center gap-6">
            {siteConfig.footerLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-xs font-medium text-text-secondary hover:text-text-primary transition-colors duration-100 ease-brand rounded-card px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  {link.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
