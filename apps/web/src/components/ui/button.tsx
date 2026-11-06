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

/* Hover effects always have a focus-visible and active twin so touch and keyboard users get them too. */
const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-canvas hover:bg-accent-hover hover:shadow-[0_0_0_4px_rgb(198_241_21/0.15),0_0_32px_rgb(198_241_21/0.3)] focus-visible:shadow-[0_0_0_4px_rgb(198_241_21/0.15),0_0_32px_rgb(198_241_21/0.3)] active:opacity-90 disabled:bg-neutral-4 disabled:text-text-secondary disabled:opacity-50",
  secondary:
    "bg-surface-2 border border-border text-text-primary hover:bg-neutral-4 hover:border-neutral-4 active:bg-surface-1 disabled:bg-surface-1 disabled:text-neutral-4 disabled:border-border",
  ghost:
    "border border-border bg-white/[0.02] text-text-primary hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-white/25 active:bg-white/[0.08] disabled:text-neutral-4",
};

/* Every size meets the 44px touch target on coarse pointers; "sm" is compact only for mouse. */
const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-11 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

export const Button = React.forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(
  function Button({ variant = "primary", size = "md", className = "", children, ...props }, ref) {
    const commonClasses = `inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,border-color,box-shadow,opacity] duration-200 ease-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;

    if ("href" in props && typeof props.href === "string") {
      const { href, ...linkProps } = props as ButtonAsLink;
      return (
        <Link href={href} ref={ref as React.Ref<HTMLAnchorElement>} className={commonClasses} {...linkProps}>
          {children}
        </Link>
      );
    }

    const { type = "button", ...buttonProps } = props as ButtonAsButton;
    return (
      <button type={type} ref={ref as React.Ref<HTMLButtonElement>} className={commonClasses} {...buttonProps}>
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
