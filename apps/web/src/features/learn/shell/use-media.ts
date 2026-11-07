"use client";
import { useSyncExternalStore } from "react";

/** Live `matchMedia`. `serverValue` is what the server render assumes; CSS carries the first paint, this only drives behaviour. */
export function useMedia(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
export const useMedium = () => useMedia("(min-width: 600px)", true);
export const useExpanded = () => useMedia("(min-width: 1024px)", true);
