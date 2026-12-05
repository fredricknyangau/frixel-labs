"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RegistryArea, SearchResponse } from "@/lib/types";

interface Entry {
  id: string;
  group: "Actions" | "Navigate" | "People";
  label: string;
  hint?: string;
  href: string;
}

/** Actions are shortcuts to registry items the caller can see; nothing is offered that the registry omitted. */
const ACTION_KEYS: Record<string, string> = {
  requests: "Review access requests",
  invites: "Create or manage invites",
  submissions: "Review submissions",
  audit: "Open the audit log",
};

export function CommandPalette({ areas }: { areas: RegistryArea[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Entry[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "error">("idle");
  const [active, setActive] = useState(0);

  const openPalette = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);

  useEffect(() => {
    window.addEventListener("open-command-palette", openPalette);
    return () => window.removeEventListener("open-command-palette", openPalette);
  }, [openPalette]);

  // Ctrl/⌘+K works anywhere on the console page, even before clicking inside a container.
  useEffect(() => {
    const onKey = (k: KeyboardEvent) => {
      if (k.key.toLowerCase() !== "k" || !(k.metaKey || k.ctrlKey)) return;
      const t = k.target as HTMLElement | null;
      if (t && t.closest("input, textarea, select, [contenteditable='true']") !== null) return;
      k.preventDefault();
      openPalette();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      inputRef.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    setQ("");
    setPeople([]);
    setSearchState("idle");
    setActive(0);
    returnFocus.current?.focus?.();
  }, []);

  // People search: debounced 200 ms, minimum 2 characters, stale requests aborted.
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) return;
    const ctl = new AbortController();
    const t = window.setTimeout(async () => {
      setSearchState("loading");
      try {
        const res = await fetch(`/api/v1/admin/search?q=${encodeURIComponent(term.slice(0, 64))}`, { credentials: "same-origin", signal: ctl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SearchResponse;
        const kindLabel: Record<string, string> = {
          learner: "Learner",
          access_request: "Request",
          person: "Person",
          course: "Course",
        };
        setPeople(
          data.groups.flatMap((g) =>
            g.items.map((i) => ({ id: `${g.kind}:${i.id}`, group: "People" as const, label: i.label, hint: `${kindLabel[g.kind] ?? g.kind} · ${i.sublabel}`, href: i.href })),
          ),
        );
        setSearchState("idle");
      } catch {
        if (!ctl.signal.aborted) setSearchState("error");
      }
    }, 200);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [q, open]);

  const entries = useMemo(() => {
    const nav = areas.flatMap((a) => a.nav.filter((n) => n.available).map((n) => ({ area: a, item: n })));
    const navigate: Entry[] = nav.map(({ area, item }) => ({ id: `nav:${area.id}:${item.key}`, group: "Navigate", label: item.label, hint: area.name, href: item.href }));
    const actions: Entry[] = nav.filter(({ item }) => ACTION_KEYS[item.key]).map(({ item }) => ({ id: `act:${item.key}`, group: "Actions", label: ACTION_KEYS[item.key], href: item.href }));
    const term = q.trim().toLowerCase();
    const match = (e: Entry) => !term || `${e.label} ${e.hint ?? ""}`.toLowerCase().includes(term);
    return [...actions.filter(match), ...navigate.filter(match), ...(term.length >= 2 ? people : [])];
  }, [areas, q, people]);

  const go = (e: Entry | undefined) => {
    if (!e) return;
    close();
    router.push(e.href);
  };

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, entries.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(entries[active]); }
  }

  let lastGroup = "";
  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onClose={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-0 mx-auto mt-[12vh] w-[min(560px,calc(100vw-2rem))] rounded-[10px] border border-border bg-surface-0 p-0 text-text-primary shadow-2xl backdrop:bg-black/70"
    >
      {open ? (
        <div>
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={entries[active] ? `pal-${entries[active].id}` : undefined}
            aria-label="Command"
            autoComplete="off"
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={onInputKey}
            placeholder="Search people, requests or jump to a page…"
            className="min-h-11 w-full border-0 border-b border-border-subtle bg-transparent px-4 text-sm text-text-primary placeholder:text-text-placeholder"
          />
          <ul id="palette-list" role="listbox" aria-label="Results" className="m-0 max-h-[50vh] list-none overflow-y-auto p-1.5">
            {entries.map((e, i) => {
              const header = e.group !== lastGroup;
              lastGroup = e.group;
              return (
                <li key={e.id} role="presentation">
                  {header ? <div className="px-2.5 pb-1 pt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta">{e.group}</div> : null}
                  <div
                    id={`pal-${e.id}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseMove={() => setActive(i)}
                    onClick={() => go(e)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-[13px] ${i === active ? "bg-surface-2" : ""}`}
                  >
                    <span>{e.label}</span>
                    {e.hint ? <span className="truncate text-xs text-text-meta">{e.hint}</span> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <p role="status" className="m-0 px-4 py-2 text-xs text-text-meta">
            {searchState === "loading" ? "Searching people…" : searchState === "error" ? "People search is unavailable right now." : entries.length === 0 ? "No matches." : q.trim().length === 1 ? "Type 2 or more characters to search people." : ""}
          </p>
        </div>
      ) : null}
    </dialog>
  );
}
