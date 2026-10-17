import React from "react";

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
}

export function Section({
  as: Component = "section",
  className = "",
  children,
  ...props
}: SectionProps) {
  return (
    <Component
      className={`py-16 sm:py-24 ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
