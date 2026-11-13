"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoutButton } from "@/features/auth/logout-button";
import { Modal } from "./modal";
import { FEEDBACK_D, focusRing, Icon, LinkPending, NAV_ITEMS, type NavCounts } from "./nav-items";

const MORE_D = "M5 12h.01M12 12h.01M19 12h.01";
const BOTTOM = ["dashboard", "session", "review", "roadmap"] as const;
const SHORT: Record<string, string> = { session: "Session" };
const TEXT_INPUT = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=true], [contenteditable=\"\"]";

/** True while a text field has focus, i.e. the on-screen keyboard is probably open. */
function useKeyboardLikelyOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setOpen(document.activeElement instanceof Element && document.activeElement.matches(TEXT_INPUT));
    const onIn = () => check(), onOut = () => setTimeout(check, 0);
    document.addEventListener("focusin", onIn); document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);
  return open;
}

/** Compact only (CSS hides it from 600px): five destinations, with More opening a bottom sheet. */
export function BottomNav({ counts, onFeedback }: { counts: NavCounts; onFeedback: () => void }) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const kb = useKeyboardLikelyOpen();
  const cell = (on: boolean) => `relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium no-underline ${focusRing} ${on ? "text-accent" : "text-fx-muted"}`;
  const items = NAV_ITEMS.filter((i) => (BOTTOM as readonly string[]).includes(i.id));
  const moreActive = NAV_ITEMS.some((i) => (i.id === "journal" || i.id === "portfolio" || i.id === "trial") && i.match(path));
  return (
    <>
      <nav aria-label="Academy" hidden={kb} data-testid="bottom-nav" className="fixed inset-x-0 bottom-0 z-40 box-border h-[var(--bottom-nav-h)] border-t border-border bg-[#050505] pb-[env(safe-area-inset-bottom)] medium:hidden">
        <ul className="grid h-14 grid-cols-5">
          {items.map((it) => {
            const on = it.match(path);
            const dot = it.id === "review" && counts.reviewDue > 0;
            return (
              <li key={it.id} className="contents">
                <Link href={it.href} aria-current={on ? "page" : undefined} className={cell(on)}>
                  <LinkPending />
                  <span className="relative"><Icon d={it.d} size={22} />{dot && <span aria-hidden="true" className="absolute -right-1 -top-0.5 size-2 rounded-full bg-accent" />}</span>
                  <span>{SHORT[it.id] ?? it.label}</span>
                  {it.id === "session" && counts.lessonCode && <span className="absolute right-1 top-1 rounded bg-surface-2 px-1 font-mono text-[0.5625rem] text-accent">{counts.lessonCode}</span>}
                  {dot && <span className="sr-only">, {counts.reviewDue} due</span>}
                </Link>
              </li>
            );
          })}
          <li className="contents">
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={cell(moreActive)}><Icon d={MORE_D} size={22} /><span>More</span></button>
          </li>
        </ul>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} label="More" variant="sheet">
        <div className="flex flex-col gap-1 p-3">
          <div className="flex items-center justify-between px-1.5">
            <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-neutral-4" />
          </div>
          <div className="flex items-center justify-between px-1.5">
            <h2 className="m-0 font-mono text-[0.6875rem] tracking-[0.12em] text-fx-subtle">MORE</h2>
            <button type="button" autoFocus onClick={() => setMore(false)} aria-label="Close" className={`inline-flex size-11 items-center justify-center rounded-md text-fx-muted ${focusRing}`}><Icon d="M6 6l12 12M18 6L6 18" /></button>
          </div>
          <ul className="flex flex-col gap-0.5">
            {NAV_ITEMS.filter((i) => i.id === "journal" || i.id === "portfolio" || i.id === "trial").map((it) => (
              <li key={it.id}>
                <Link href={it.href} onClick={() => setMore(false)} aria-current={it.match(path) ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg p-2.5 text-sm text-text-primary no-underline ${focusRing}`}><Icon d={it.d} />{it.label}</Link>
              </li>
            ))}
            <li><button type="button" onClick={() => { setMore(false); onFeedback(); }} className={`flex min-h-11 w-full items-center gap-3 rounded-lg p-2.5 text-left text-sm ${focusRing}`}><Icon d={FEEDBACK_D} />Send feedback</button></li>
            <li>
              <div className="flex min-h-11 items-center gap-3 p-2.5 text-sm text-fx-subtle"><Icon d={FEEDBACK_D} /><span className="flex-1">Study partner</span><span className="rounded border border-neutral-4 px-1.5 py-px font-mono text-[0.625rem]">PLANNED</span></div>
            </li>
            <li><LogoutButton label="Sign out" className={`flex min-h-11 w-full items-center gap-3 rounded-lg p-2.5 text-left text-sm ${focusRing}`}><Icon d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />Sign out</LogoutButton></li>
          </ul>
        </div>
      </Modal>
    </>
  );
}
