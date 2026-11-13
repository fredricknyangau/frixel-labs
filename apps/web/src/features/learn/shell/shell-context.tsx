"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { TOOLS_COOKIE, writeLayoutCookie, type ToolsState } from "./layout-state";

export type SessionInfo = { code: string | null; step: string };
type Shell = {
  userId: string;
  toolsVisible: boolean; setToolsVisible: (v: boolean) => void;
  sheetOpen: boolean; setSheetOpen: (v: boolean) => void;
  session: SessionInfo | null; setSession: (s: SessionInfo | null) => void;
};
const Ctx = createContext<Shell | null>(null);
export function useShell(): Shell { const s = useContext(Ctx); if (!s) throw new Error("useShell needs <ShellProvider>"); return s; }

/** Page-level UI state the app bar and the session page share: tools panel visibility, the compact sheet, and the open lesson's code and step. */
export function ShellProvider({ userId, initialTools, children }: { userId: string; initialTools: ToolsState; children: ReactNode }) {
  const [toolsVisible, setVisible] = useState(initialTools === "shown");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const setToolsVisible = useCallback((v: boolean) => { setVisible(v); writeLayoutCookie(TOOLS_COOKIE, v ? "shown" : "hidden"); }, []);
  const value = useMemo(() => ({ userId, toolsVisible, setToolsVisible, sheetOpen, setSheetOpen, session, setSession }), [userId, toolsVisible, setToolsVisible, sheetOpen, session]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
