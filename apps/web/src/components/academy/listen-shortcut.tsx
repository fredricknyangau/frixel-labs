"use client";

import { usePathname } from "next/navigation";
import { READ_ALOUD_EVENT } from "@/features/learn/reader/read-aloud";

/** Header shortcut on lesson pages: toggles whole-lesson read-aloud (the lesson reader owns the speech). */
export function ListenShortcut() {
  const path = usePathname();
  if (!/^\/learn\/courses\/[^/]+\/[^/]+$/.test(path)) return null;
  return (
    <button type="button" aria-label="Listen to lesson" onClick={() => window.dispatchEvent(new Event(READ_ALOUD_EVENT))}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-border px-3 text-sm hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      <svg aria-hidden viewBox="0 0 16 16" className="size-4"><path d="M2.5 6h2.2L8 3v10L4.7 10H2.5z" fill="currentColor" /><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      <span className="hidden sm:inline">Listen</span>
    </button>
  );
}
