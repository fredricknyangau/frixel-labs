"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * A small disclosure menu: a button with aria-expanded + a panel. Closes on Escape (focus returns to the
 * button), on outside click and when the route changes. Used for the course switcher and the account menu.
 */
export function Menu({ label, icon, hideLabelBelowSm = false, children, align = "right" }: { label: string; icon?: React.ReactNode; hideLabelBelowSm?: boolean; children: React.ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); if (open) setOpen(false); }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    const onClick = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onClick); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} aria-label={hideLabelBelowSm ? label : undefined} onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-border px-3 text-sm hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
        {icon}
        <span className={hideLabelBelowSm ? "hidden sm:inline" : ""}>{label}</span>
        <svg aria-hidden viewBox="0 0 16 16" className="hidden size-3 sm:block"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {open && <div id={id} className={`absolute ${align === "right" ? "right-0" : "left-0"} z-[60] mt-2 w-64 max-w-[85vw] rounded-lg border border-border bg-surface-1 p-2 shadow-lg`}>{children}</div>}
    </div>
  );
}
