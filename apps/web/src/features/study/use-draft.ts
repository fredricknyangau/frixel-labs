"use client";
import { useCallback, useEffect, useState } from "react";
import { draftStorageKey } from "@/lib/local-data";
import { useShell } from "@/features/learn/shell/shell-context";

/**
 * Drafts survive bad connections (G11): text is kept in localStorage until the server confirms the save, then cleared.
 * Every storage access is wrapped: private windows and blocked storage must not break the page.
 */
export function useDraft(key: string, initial = ""): [string, (v: string) => void, () => void] {
  const { userId } = useShell();
  const storageKey = draftStorageKey(userId, key);
  const legacyKey = `frixel.draft.${key}`; // pre-scoping key: never read (it may belong to someone else), deleted on first read
  const [value, setValue] = useState(initial);
  useEffect(() => {
    // restore after hydration (not during render, which would mismatch the server HTML)
    const t = setTimeout(() => { try { window.localStorage.removeItem(legacyKey); const saved = window.localStorage.getItem(storageKey); if (saved !== null) setValue(saved); } catch { /* storage unavailable */ } }, 0);
    return () => clearTimeout(t);
  }, [storageKey, legacyKey]);
  const set = useCallback((v: string) => {
    setValue(v);
    try { window.localStorage.setItem(storageKey, v); } catch { /* ignore */ }
  }, [storageKey]);
  const clear = useCallback(() => { try { window.localStorage.removeItem(storageKey); } catch { /* ignore */ } }, [storageKey]);
  return [value, set, clear];
}
