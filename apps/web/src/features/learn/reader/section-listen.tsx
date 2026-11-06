"use client";

import { useEffect, useRef } from "react";
import type { ReadAloud } from "./read-aloud";

/**
 * Adds a "Listen" button after each section heading. The lesson HTML is a trusted string from the API, so
 * the buttons are created once in an effect (like the code-copy buttons). Their label and pressed state are
 * then UPDATED in place (never re-created), so keyboard focus stays on the button the learner pressed.
 */
export function SectionListen({ articleId, ra }: { articleId: string; ra: ReadAloud }) {
  const latest = useRef(ra);
  useEffect(() => { latest.current = ra; });

  useEffect(() => {
    if (!ra.supported) return;
    const article = document.getElementById(articleId);
    if (!article) return;
    const added: HTMLButtonElement[] = [];
    article.querySelectorAll<HTMLHeadingElement>(":scope > h2").forEach((h) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "section-listen";
      b.dataset.section = h.id;
      b.dataset.title = (h.firstChild?.textContent ?? h.textContent ?? "").trim();
      b.addEventListener("click", () => {
        const { activeId, state, play, pause, resume } = latest.current;
        if (activeId === h.id && state === "playing") pause();
        else if (activeId === h.id && state === "paused") resume();
        else play(h.id);
      });
      h.appendChild(b);
      added.push(b);
    });
    return () => added.forEach((b) => b.remove());
  }, [articleId, ra.supported]);

  useEffect(() => {
    document.querySelectorAll<HTMLButtonElement>(`#${articleId} .section-listen`).forEach((b) => {
      const mine = ra.activeId === b.dataset.section;
      const title = b.dataset.title ?? "";
      b.setAttribute("aria-pressed", String(mine && ra.state !== "idle"));
      b.setAttribute("aria-label", mine && ra.state === "playing" ? `Pause: ${title}` : mine && ra.state === "paused" ? `Resume: ${title}` : `Listen to section: ${title}`);
      b.textContent = mine && ra.state === "playing" ? "Pause" : mine && ra.state === "paused" ? "Resume" : "Listen";
    });
  }, [articleId, ra.supported, ra.state, ra.activeId]);
  return null;
}
