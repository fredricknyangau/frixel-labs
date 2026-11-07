/** Layout-only cookies for the learner shell. They hold a UI preference, never an identifier. */
export const SIDEBAR_COOKIE = "fx_sidebar";
export const TOOLS_COOKIE = "fx_session_tools";
export type SidebarState = "full" | "collapsed";
export type ToolsState = "shown" | "hidden";

export const parseSidebar = (v: string | undefined): SidebarState => (v === "collapsed" ? "collapsed" : "full");
export const parseTools = (v: string | undefined): ToolsState => (v === "hidden" ? "hidden" : "shown");

/** Browser-side write. SameSite=Lax, one year, site-wide path. */
export function writeLayoutCookie(name: string, value: string) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch { /* cookies blocked: the state still works for this page view */ }
}
