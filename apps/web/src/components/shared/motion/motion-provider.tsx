"use client";

import { LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Honour the OS "reduce motion" setting for every Framer Motion animation, and load
 * only the animation feature set (no drag/layout) to keep the bundle small.
 * Client islands must use the `m` component, not `motion` (strict mode enforces this).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
