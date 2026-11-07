"use client";
import { usePathname } from "next/navigation";
import { PilotFeedbackCard } from "../sidebar/feedback-card";
import { Modal } from "./modal";
import { FEEDBACK_D, focusRing, Icon, NavList, type NavCounts } from "./nav-items";

const eyebrow = "px-2.5 pb-2 font-mono text-[0.6875rem] tracking-[0.12em] text-[#8A8A8A]";

function StudyPartner() {
  return (
    <div>
      <p className={eyebrow}>COMING LATER</p>
      <div className="flex items-center gap-3 p-2.5 text-sm text-[#8A8A8A]">
        <Icon d={FEEDBACK_D} />
        <span className="flex-1">Study partner</span>
        <span className="rounded border border-neutral-4 px-1.5 py-px font-mono text-[0.625rem]">PLANNED</span>
      </div>
    </div>
  );
}

/**
 * Medium and expanded sidebar. One element; CSS decides full (248px) or rail (72px) from the server-read cookie
 * (data-sidebar on the shell) and the viewport, so the first paint is right with no flash.
 */
export function Sidebar({ counts, onFeedback }: { counts: NavCounts; onFeedback: () => void }) {
  const path = usePathname();
  return (
    <aside id="fx-sidebar" className="fx-side" aria-label="Sidebar">
      <nav aria-label="Academy">
        <p className={`${eyebrow} fx-full`}>LEARN</p>
        <NavList path={path} counts={counts} />
      </nav>
      <div className="fx-full"><StudyPartner /></div>
      <div className="mt-auto flex flex-col gap-3.5">
        <div className="fx-full"><PilotFeedbackCard /></div>
        <button type="button" onClick={onFeedback} data-tip="Send feedback" className={`fx-railonly fx-item relative min-h-11 items-center justify-center rounded-lg text-[#B5B5B5] hover:text-text-primary ${focusRing}`}>
          <Icon d={FEEDBACK_D} /><span className="sr-only">Send feedback</span>
        </button>
      </div>
    </aside>
  );
}

/** Medium: the full sidebar as a modal overlay drawer. */
export function SidebarDrawer({ open, onClose, counts }: { open: boolean; onClose: () => void; counts: NavCounts }) {
  const path = usePathname();
  return (
    <Modal open={open} onClose={onClose} label="Academy navigation" variant="drawer" id="fx-drawer">
      <div className="flex flex-col gap-6 px-3.5 py-3">
        <div className="flex items-center justify-between">
          <p className={`${eyebrow} pb-0`}>LEARN</p>
          <button type="button" onClick={onClose} aria-label="Close navigation" className={`inline-flex size-11 items-center justify-center rounded-md text-[#B5B5B5] hover:text-text-primary ${focusRing}`}>
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
        <nav aria-label="Academy"><NavList path={path} counts={counts} onNavigate={onClose} /></nav>
        <StudyPartner />
        <PilotFeedbackCard />
      </div>
    </Modal>
  );
}

/** The feedback form in a small dialog: used by the rail icon and the compact More sheet. */
export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Send feedback" variant="modal">
      <div className="flex flex-col gap-2 p-3">
        <PilotFeedbackCard startOpen />
        <button type="button" onClick={onClose} className={`min-h-11 rounded-md border border-neutral-4 px-3 text-[0.8125rem] font-medium ${focusRing}`}>Close</button>
      </div>
    </Modal>
  );
}
