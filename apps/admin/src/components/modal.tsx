"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Modal on the native <dialog> element: focus is trapped, Escape closes, the page behind is inert,
 * and the heading names the dialog for screen readers. The parent controls `open`.
 */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-border bg-surface-1 p-0 text-text-primary backdrop:bg-black/70"
    >
      {open ? (
        <div className="space-y-4 p-5">
          <h2 id="modal-title" className="text-lg font-semibold tracking-tight">{title}</h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
