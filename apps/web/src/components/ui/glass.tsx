import React from "react";

export interface GlassProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
}

/** Translucent panel with a gradient hairline. Blur is applied by CSS only where it is cheap (md+). */
export function Glass({ as: Component = "div", className = "", children, ...props }: GlassProps) {
  return (
    <Component className={`glass rounded-2xl ${className}`} {...props}>
      {children}
    </Component>
  );
}
