import type { CSSProperties, ElementType, HTMLAttributes } from "react";

type RevealProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  /** Stagger position among siblings (each step ≈ 4% of scroll range). */
  index?: number;
  /** Time-based entrance on page load instead of on scroll (above the fold). */
  onPageLoad?: boolean;
  /** Milliseconds, only used with `onPageLoad`. */
  delay?: number;
};

/**
 * Entrance wrapper. Server component; the effect is pure CSS (see .reveal / .enter
 * in globals.css), so content is never hidden waiting on JavaScript, and it is
 * lighter on small screens and off under prefers-reduced-motion.
 */
export function Reveal({ as: Tag = "div", index = 0, onPageLoad = false, delay = 0, className = "", style, ...rest }: RevealProps) {
  return (
    <Tag
      className={`${onPageLoad ? "enter" : "reveal"} ${className}`}
      style={{ "--i": index, "--d": delay, ...style } as CSSProperties}
      {...rest}
    />
  );
}
