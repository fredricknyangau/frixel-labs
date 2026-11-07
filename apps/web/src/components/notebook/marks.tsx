import type { ReactNode } from "react";

/**
 * Hand-drawn-feel marks, built as SVG/CSS only. They are decorative: every SVG is
 * aria-hidden and any meaning (a number, a label) is real text next to it.
 */

/** Lime highlighter stroke behind real text. */
export function Highlight({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`hl ${className}`}>{children}</span>;
}

/** A wavy underline that sits under its parent's text. Put it in a `relative` wrapper. */
export function HandUnderline({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden focusable="false" viewBox="0 0 120 8" preserveAspectRatio="none" className={`nb-draw pointer-events-none absolute inset-x-0 -bottom-1.5 h-2 w-full ${className}`}>
      <path className="nb-reveal-line" d="M2 5 C 25 1, 40 7, 62 4 S 100 2, 118 5" fill="none" stroke="#C6F115" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A square bracket drawn down the left edge of its (relative) parent. */
export function Bracket({ className = "", color = "#C6F115" }: { className?: string; color?: string }) {
  return (
    <svg aria-hidden focusable="false" viewBox="0 0 12 100" preserveAspectRatio="none" className={`pointer-events-none absolute inset-y-0 left-0 h-full w-3 ${className}`}>
      <path d="M10 2 C 3 3, 2 6, 2 12 L 2 88 C 2 94, 3 97, 10 98" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A curved hand-drawn arrow between steps. */
export function StepArrow({ direction = "right", className = "" }: { direction?: "right" | "down"; className?: string }) {
  return (
    <svg aria-hidden focusable="false" viewBox="0 0 48 24" className={`h-5 w-10 shrink-0 text-accent ${direction === "down" ? "rotate-90" : ""} ${className}`}>
      <path d="M2 14 C 12 4, 26 20, 44 11 M36 5 L 45 11 L 37 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A number inside a hand-drawn circle. The number itself is real text. */
export function CircledNumber({ n, className = "" }: { n: number | string; className?: string }) {
  return (
    <span className={`relative inline-grid size-8 shrink-0 place-items-center font-mono text-sm text-text-primary ${className}`}>
      <svg aria-hidden focusable="false" viewBox="0 0 32 32" className="absolute inset-0 size-full text-accent">
        <path d="M16 3.5 C 24 3, 29.5 9, 28.5 16.5 C 27.5 24, 21 29, 14.5 28.5 C 7 28, 3 22, 3.8 15 C 4.5 8.5, 10 4, 17 4.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="relative">{n}</span>
    </span>
  );
}
