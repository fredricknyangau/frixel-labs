"use client";

import { useEffect, useRef, type ReactNode } from "react";

export interface EntityDrawerProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}

export function EntityDrawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  badge,
  children,
  footer,
  width = "440px",
}: EntityDrawerProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement;

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          return;
        }

        // Focus trap
        if (e.key === "Tab" && drawerRef.current) {
          const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (focusables.length === 0) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];

          if (e.shiftKey) {
            if (document.activeElement === first) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";

      // Focus drawer or first element
      const focusTimeout = setTimeout(() => {
        if (drawerRef.current) {
          const firstInput = drawerRef.current.querySelector<HTMLElement>(
            "button, input, [tabindex]:not([tabindex='-1'])"
          );
          if (firstInput) {
            firstInput.focus();
          } else {
            drawerRef.current.focus();
          }
        }
      }, 50);

      return () => {
        document.removeEventListener("keydown", handleKeyDown);
        document.body.style.overflow = "";
        clearTimeout(focusTimeout);
        if (triggerRef.current && typeof triggerRef.current.focus === "function") {
          triggerRef.current.focus();
        }
      };
    }
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="presentation">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 transition-opacity backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entity-drawer-title"
        tabIndex={-1}
        style={{ width: `min(${width}, 100vw)` }}
        className="fixed inset-y-0 right-0 z-50 flex flex-col bg-surface-0 border-l border-border shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle bg-surface-0">
          <div className="flex flex-col gap-0.5">
            {eyebrow ? (
              <span className="font-mono text-[11px] tracking-[0.08em] uppercase text-text-meta">
                {eyebrow}
              </span>
            ) : null}
            <div className="flex items-center gap-2">
              <h2
                id="entity-drawer-title"
                className="m-0 text-lg font-semibold text-text-primary tracking-[-0.015em]"
              >
                {title}
              </h2>
              {badge}
            </div>
            {subtitle ? (
              <div className="text-xs text-text-secondary mt-0.5">{subtitle}</div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

        {/* Footer */}
        {footer ? (
          <div className="p-4 px-5 border-t border-border-subtle bg-surface-0 flex items-center justify-end gap-3">
            {footer}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

