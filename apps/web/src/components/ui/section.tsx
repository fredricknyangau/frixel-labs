import React from "react";
import { Container } from "./container";

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
  /**
   * default: padded section.
   * ruled: full-bleed hairline underneath, content in a ruled column; children
   * own their own padding so internal grids can touch the rules.
   */
  variant?: "default" | "ruled";
  /** Classes for the inner column (ruled variant only). */
  containerClassName?: string;
}

export function Section({
  as: Component = "section",
  variant = "default",
  className = "",
  containerClassName = "",
  children,
  ...props
}: SectionProps) {
  if (variant === "ruled") {
    return (
      <Component className={`border-b border-border/60 ${className}`} {...props}>
        <Container ruled className={containerClassName}>
          {children}
        </Container>
      </Component>
    );
  }

  return (
    <Component className={`py-16 sm:py-24 ${className}`} {...props}>
      {children}
    </Component>
  );
}
