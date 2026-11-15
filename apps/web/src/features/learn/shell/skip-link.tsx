"use client";
import { useEffect } from "react";

const TARGET = "main-content";

/** Focus the visible `#main-content`. Streaming first parses the real page inside a `<div hidden>`, where `focus()` does nothing. */
function tryFocusMain(): boolean {
  const el = document.getElementById(TARGET);
  if (!el || el.closest("[hidden]")) return false;
  el.focus();
  return document.activeElement === el;
}

/**
 * Focus `#main-content` as soon as it is in place (the page streams in after the loading skeleton). Streaming moves nodes in
 * steps and a focus that lands mid-move is dropped, so after the first success focus is re-asserted for 1.5s, but only while
 * nothing else holds it (the body, the skip link or the target). Gives up after 10s.
 */
function focusMainWhenReady(from?: Element): () => void {
  let settle: ReturnType<typeof setTimeout> | undefined;
  const idle = () => { const a = document.activeElement; return !a || a === document.body || a === from || a.id === TARGET; };
  const stop = () => { obs.disconnect(); clearTimeout(timer); clearTimeout(settle); };
  const step = () => {
    if (!idle()) return stop(); // the user moved on
    if (document.activeElement?.id !== TARGET && tryFocusMain() && settle === undefined) settle = setTimeout(stop, 1500);
  };
  const obs = new MutationObserver(step);
  const timer = setTimeout(stop, 10_000);
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  step();
  return stop;
}

/**
 * "Skip to content". The href keeps it working before hydration (the browser jumps to the fragment). The loading skeleton has
 * no `#main-content`, so a jump taken while the page is still streaming finds no target; on mount, and on every click after
 * hydration, focus is moved to the real `<main>` as soon as it is in the DOM, so streaming can never strand focus on `<body>`.
 */
export function SkipLink({ className }: { className: string }) {
  useEffect(() => (window.location.hash === `#${TARGET}` ? focusMainWhenReady() : undefined), []);
  return (
    <a href={`#${TARGET}`} className={className} onClick={(e) => { e.preventDefault(); history.replaceState(null, "", `#${TARGET}`); focusMainWhenReady(e.currentTarget); }}>
      Skip to content
    </a>
  );
}
