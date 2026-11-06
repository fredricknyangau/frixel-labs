import React from "react";
import Link from "next/link";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}

export type ButtonAsButton = ButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonBaseProps> & {
    href?: undefined;
  };

export type ButtonAsLink = ButtonBaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonBaseProps> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-canvas hover:bg-accent-hover active:opacity-95 disabled:bg-neutral-4 disabled:text-text-secondary disabled:opacity-50",
  secondary:
    "bg-surface-2 border border-border text-text-primary hover:bg-neutral-4 hover:border-neutral-4 active:bg-surface-1 disabled:bg-surface-1 disabled:text-neutral-4 disabled:border-border",
  ghost:
    "bg-transparent border border-transparent text-text-secondary hover:bg-surface-1 hover:text-text-primary active:bg-surface-2 disabled:text-neutral-4",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-[28px] px-3 text-xs",
  md: "h-[36px] px-4 text-sm",
  lg: "h-[44px] px-5 text-base",
};

export const Button = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps
>(function Button(
  {
    variant = "primary",
    size = "md",
    className = "",
    children,
    ...props
  },
  ref
) {
  const commonClasses = `inline-flex items-center justify-center font-medium rounded-card whitespace-nowrap transition-colors duration-100 ease-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;

  if ("href" in props && typeof props.href === "string") {
    const { href, ...linkProps } = props as ButtonAsLink;
    return (
      <Link
        href={href}
        ref={ref as React.Ref<HTMLAnchorElement>}
        className={commonClasses}
        {...linkProps}
      >
        {children}
      </Link>
    );
  }

  const { type = "button", ...buttonProps } = props as ButtonAsButton;
  return (
    <button
      type={type}
      ref={ref as React.Ref<HTMLButtonElement>}
      className={commonClasses}
      {...buttonProps}
    >
      {children}
    </button>
  );
});

Button.displayName = "Button";
