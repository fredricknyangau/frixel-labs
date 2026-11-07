"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { n: "00", label: "Start here", href: "/learn/start", match: ["/learn/start", "/learn/welcome"] },
  { n: "01", label: "Map", href: "/learn/map", match: ["/learn/map"] },
  { n: "02", label: "Plan", href: "/learn/plan", match: ["/learn/plan"] },
  { n: "03", label: "Method", href: "/learn/method", match: ["/learn/method"] },
  { n: "04", label: "Study", href: "/learn/study", match: ["/learn/courses", "/learn/study", "/learn/guides"] },
  { n: "05", label: "Quiz", href: "/learn/study?to=quiz", match: [] as string[] },
  { n: "06", label: "Journal", href: "/learn/journal", match: ["/learn/journal", "/learn/review"] },
];

/** Numbered session tabs (doc 11 §4). On phones: a compact stepper, the current step shows its name. */
export function StudyNav() {
  const path = usePathname();
  return (
    <nav aria-label="Study session" className="border-b border-border/60 bg-black/90">
      <ol className="gutter relative mx-auto flex max-w-6xl gap-0.5 overflow-x-auto py-1">
        {TABS.map((t) => {
          const current = t.match.some((m) => path === m || path.startsWith(`${m}/`));
          return (
            <li key={t.n} className="shrink-0">
              <Link href={t.href} aria-current={current ? "step" : undefined} className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-[0.8125rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${current ? "bg-accent text-canvas" : "text-text-secondary hover:text-text-primary"}`}>
                <span className="font-mono text-[0.6875rem] opacity-70">{t.n}</span>
                <span className={current ? "" : "sr-only sm:not-sr-only"}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
