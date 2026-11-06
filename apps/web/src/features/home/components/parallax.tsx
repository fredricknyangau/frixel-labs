"use client";

import { m, useReducedMotion, useScroll, useTransform } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Scroll-linked vertical drift. Client island for the hero only.
 * - Off entirely under prefers-reduced-motion (MotionConfig does not cover scroll-linked values).
 * - Cancelled below lg by CSS (`max-lg:!transform-none`), where the hero is a single column.
 */
export function Parallax({
  children,
  className = "",
  distance,
}: {
  children: ReactNode;
  className?: string;
  /** Pixels travelled over the first 900px of page scroll. */
  distance: number;
}) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 900], [0, distance]);

  if (reduce) return <div className={className}>{children}</div>;
  return (
    <m.div style={{ y }} className={`max-lg:!transform-none ${className}`}>
      {children}
    </m.div>
  );
}
