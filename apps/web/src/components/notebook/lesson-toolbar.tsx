import type { ReactNode } from "react";

/** The sticky lesson toolbar. Layout only: the reader supplies the controls. */
export function LessonToolbar({ children, label = "Lesson tools" }: { children: ReactNode; label?: string }) {
  return (
    <div role="toolbar" aria-label={label} className="sticky top-[calc(var(--app-bar-h)+env(safe-area-inset-top))] z-40 -mx-1 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-black/95 px-3 py-2 shadow-[0_8px_24px_rgb(0_0_0/0.5)]">
      {children}
    </div>
  );
}
