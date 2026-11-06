"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useEffect, useState } from "react";
import { nav } from "@/config/home-content";
import { Button, Logo } from "@/components/home/_primitives";

function NairobiClock() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Nairobi",
      hour: "2-digit",
      minute: "2-digit",
    });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="hidden items-center gap-2 rounded-full border border-border px-3 py-1 font-mono text-[11px] text-text-secondary lg:inline-flex">
      <span className="size-1.5 animate-pulse-dot rounded-full bg-accent" />
      Nairobi {time ?? "--:--"} EAT
    </span>
  );
}

export function Navbar() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background,border-color,backdrop-filter] duration-500 ${
        scrolled || open ? "border-border/60 bg-black/70 backdrop-blur-xl" : "border-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6 md:px-10" aria-label="Main">
        <Link href="/" aria-label="Frixel Labs home">
          <Logo />
        </Link>

        <ul className="hidden items-center gap-8 md:flex">
          {nav.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="text-[13px] text-text-secondary transition-colors hover:text-text-primary">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <NairobiClock />
          <span className="hidden sm:block">
            <Button href="/contact" className="h-9 px-4">
              Start a project
            </Button>
          </span>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-full border border-border md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="relative block h-2.5 w-3.5">
              <span className={`absolute left-0 h-px w-full bg-text-primary transition-transform ${open ? "top-1 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 h-px w-full bg-text-primary transition-transform ${open ? "top-1 -rotate-45" : "top-2"}`} />
            </span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            id="mobile-nav"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-border/60 px-6 md:hidden"
          >
            {[...nav, { label: "Start a project", href: "/contact" }].map((item) => (
              <li key={item.href} className="border-b border-border/60 last:border-0">
                <Link href={item.href} onClick={() => setOpen(false)} className="block py-4 text-[15px]">
                  {item.label}
                </Link>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </header>
  );
}
