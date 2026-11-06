"use client";

import { useEffect, useState } from "react";

/**
 * Adds a "Copy" button to every code block inside the lesson article.
 * Copying is always allowed (docs 03: lesson content is never copy-protected).
 * The buttons are created in an effect because the HTML itself comes from the
 * API as a trusted string.
 */
export function CodeCopy({ articleId }: { articleId: string }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const article = document.getElementById(articleId);
    if (!article) return;
    const added: HTMLButtonElement[] = [];
    article.querySelectorAll("pre").forEach((pre, i) => {
      if (pre.querySelector(".code-copy")) return;
      pre.setAttribute("data-has-copy", "");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "code-copy";
      b.textContent = "Copy";
      b.setAttribute("aria-label", `Copy code block ${i + 1}`);
      b.addEventListener("click", async () => {
        const code = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
        try {
          await navigator.clipboard.writeText(code);
          b.textContent = "Copied";
          setMessage(`Code block ${i + 1} copied.`);
        } catch {
          setMessage("Copy failed. Select the code and copy it manually.");
        }
        setTimeout(() => { b.textContent = "Copy"; }, 1500);
      });
      pre.appendChild(b);
      added.push(b);
    });
    return () => added.forEach((b) => b.remove());
  }, [articleId]);
  return <p role="status" aria-live="polite" className="sr-only">{message}</p>;
}
