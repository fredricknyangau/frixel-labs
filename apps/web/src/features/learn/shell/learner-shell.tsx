"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AppBar } from "./app-bar";
import { BottomNav } from "./bottom-nav";
import { SIDEBAR_COOKIE, writeLayoutCookie, type SidebarState, type ToolsState } from "./layout-state";
import type { NavCounts } from "./nav-items";
import { FeedbackDialog, Sidebar, SidebarDrawer } from "./sidebar";
import { ShellProvider } from "./shell-context";
import { TimerProvider } from "./timer-context";
import { useExpanded } from "./use-media";

type Props = { userId: string; name: string; counts: NavCounts; initialSidebar: SidebarState; initialTools: ToolsState; children: ReactNode };

/**
 * Learner app frame: fixed app bar, sidebar (full / rail by cookie + viewport), medium drawer, compact bottom nav.
 * The wrapper's data-sidebar comes from the server-read cookie, so CSS paints the right width on the first frame.
 */
export function LearnerShell({ userId, name, counts, initialSidebar, initialTools, children }: Props) {
  const [sidebar, setSidebarState] = useState<SidebarState>(initialSidebar);
  const [drawer, setDrawer] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const expanded = useExpanded();
  // A page restored from the back/forward cache (e.g. Back after sign-out) must not show stale account data: reload it.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function toggleSidebar() {
    if (!expanded) { setDrawer((d) => !d); return; }
    const next: SidebarState = sidebar === "full" ? "collapsed" : "full";
    setSidebarState(next); writeLayoutCookie(SIDEBAR_COOKIE, next);
  }
  return (
    <ShellProvider userId={userId} initialTools={initialTools}>
      <TimerProvider>
        <div className="fx-shell contents" data-sidebar={sidebar} data-testid="fx-shell">
          <AppBar name={name} onToggleSidebar={toggleSidebar} sidebarExpanded={expanded ? sidebar === "full" : drawer} isExpandedViewport={expanded} />
          <Sidebar counts={counts} onFeedback={() => setFeedback(true)} />
          <SidebarDrawer open={drawer && !expanded} onClose={() => setDrawer(false)} counts={counts} />
          <div className="fx-body flex flex-1 flex-col">{children}</div>
          <BottomNav counts={counts} onFeedback={() => setFeedback(true)} />
          <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} />
        </div>
      </TimerProvider>
    </ShellProvider>
  );
}
