"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Props = { open: boolean; onClose: () => void; label: string; variant: "drawer" | "sheet" | "modal"; children: ReactNode; id?: string };

/**
 * One modal surface for the drawer, bottom sheets and the small dialog. Built on the native <dialog>: showModal() makes
 * the rest of the page inert (focus is trapped), Esc closes it, and the backdrop is the dialog box itself so a click
 * on it closes. We add: body scroll lock and focus return to whatever opened it.
 */
export function Modal({ open, onClose, label, variant, children, id }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && d.open) d.close();
    return () => { if (d.open) d.close(); };
  }, [open]);

  useEffect(() => {
    const d = ref.current; if (!d) return;
    const done = () => {
      document.documentElement.style.overflow = "";
      const back = opener.current; opener.current = null;
      if (back?.isConnected) back.focus();
      onCloseRef.current();
    };
    // showModal() makes the page inert, but Tab can still leave through the browser UI; wrap it so focus stays inside.
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const f = [...d.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.getClientRects().length > 0);
      if (f.length === 0) return;
      const first = f[0]!, last = f[f.length - 1]!, at = document.activeElement;
      if (e.shiftKey && (at === first || !d.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !d.contains(at))) { e.preventDefault(); first.focus(); }
    };
    d.addEventListener("close", done);
    d.addEventListener("keydown", trap);
    return () => { d.removeEventListener("close", done); d.removeEventListener("keydown", trap); };
  }, []);

  const surface = variant === "drawer" ? "fx-drawer" : variant === "sheet" ? "fx-sheet" : "fx-modal";
  return (
    <dialog ref={ref} id={id} aria-label={label} className={`fx-dialog ${surface}`}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      {open && children}
    </dialog>
  );
}
