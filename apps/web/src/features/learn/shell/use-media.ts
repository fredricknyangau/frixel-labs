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

/** The paper (about 600px) plus a 280px tools column and the gap, with the page's side padding. */
const ROOM_FOR_TOOLS = 944;

/**
 * Is there room to show the tools panel BESIDE the paper? It measures the learner body (the viewport minus the sidebar, which the
 * learner can collapse), not the viewport, so a laptop with the full sidebar gets the sheet instead of a panel that wraps under
 * the paper and cannot stay in view. True on the server (CSS lays out the first paint); the measurement corrects it after mount.
 */
export function useToolsBeside(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const body = document.querySelector(".fx-body");
      const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(cb);
      if (body) ro?.observe(body);
      window.addEventListener("resize", cb);
      return () => { ro?.disconnect(); window.removeEventListener("resize", cb); };
    },
    () => {
      const body = document.querySelector(".fx-body");
      if (!body) return window.innerWidth >= ROOM_FOR_TOOLS;
      const cs = getComputedStyle(body);
      return body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) >= ROOM_FOR_TOOLS;
    },
    () => true,
  );
}
