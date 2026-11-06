"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * Drafts survive bad connections (G11): text is kept in localStorage until the server confirms the save, then cleared.
 * Every storage access is wrapped: private windows and blocked storage must not break the page.
 */
export function useDraft(key: string, initial = ""): [string, (v: string) => void, () => void] {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    // restore after hydration (not during render, which would mismatch the server HTML)
    const t = setTimeout(() => { try { const saved = window.localStorage.getItem(`frixel.draft.${key}`); if (saved !== null) setValue(saved); } catch { /* storage unavailable */ } }, 0);
    return () => clearTimeout(t);
  }, [key]);
  const set = useCallback((v: string) => {
    setValue(v);
    try { window.localStorage.setItem(`frixel.draft.${key}`, v); } catch { /* ignore */ }
  }, [key]);
  const clear = useCallback(() => { try { window.localStorage.removeItem(`frixel.draft.${key}`); } catch { /* ignore */ } }, [key]);
  return [value, set, clear];
}
