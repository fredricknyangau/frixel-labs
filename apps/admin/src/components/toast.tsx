"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Tone = "ok" | "bad" | "info";
interface ToastItem {
  id: number;
  tone: Tone;
  message: string;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

/** Polite live region + transient messages. Errors stay longer; nothing here ever receives an email or invite link. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);

  const push = useCallback((message: string, tone: Tone = "info") => {
    const id = next.current++;
    setItems((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), tone === "bad" ? 9000 : 5000);
  }, []);

  const border = { ok: "border-[#1D3A27]", bad: "border-[#43211E]", info: "border-border" } as const;
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2 md:bottom-4" role="region" aria-label="Notifications">
        {items.map((t) => (
          <div key={t.id} role={t.tone === "bad" ? "alert" : "status"} className={`pointer-events-auto flex items-start gap-3 rounded-md border bg-surface-1 px-3 py-2.5 text-xs text-text-primary shadow-2xl ${border[t.tone]}`}>
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))} className="min-h-6 min-w-6 rounded text-text-secondary hover:text-text-primary">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
