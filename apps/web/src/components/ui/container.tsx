import React from "react";

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  /**
   * Draw hairlines down both sides of the column (the page's ruled-grid look).
   * The column is centred and capped, so wide screens never stretch the layout.
   */
  ruled?: boolean;
}

/** Centred content column with a safe-area-aware gutter. */
export function Container({
  as: Component = "div",
  ruled = false,
  className = "",
  children,
  ...props
}: ContainerProps) {
  return (
    <Component
      className={`mx-auto w-full max-w-[1200px] min-[1920px]:max-w-[1320px] ${
        ruled ? "ruled-safe border-x border-border/60" : "gutter"
      } ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
