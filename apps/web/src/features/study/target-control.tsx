"use client";
import { useId, useState } from "react";
import { WEEKLY } from "./lengths";

const PRESETS = [3, 5, 7] as const;

/**
 * Weekly session target: "No target", the usual 3 / 5 / 7, or a custom 1-28 (ADR-0024). `null` means no target. Like
 * DurationControl it only calls onChange with a valid value and reports validity through onValid.
 */
export function TargetControl({ value, onChange, onValid, label = "Study sessions per week", tone = "dark" }: { value: number | null; onChange: (n: number | null) => void; onValid?: (ok: boolean) => void; label?: string; tone?: "dark" | "paper" }) {
  const id = useId();
  const isPreset = value !== null && (PRESETS as readonly number[]).includes(value);
  const [custom, setCustom] = useState(value !== null && !isPreset);
  const [text, setText] = useState(value === null ? "" : String(value));
  const [error, setError] = useState("");
  const paper = tone === "paper";
  const chip = (on: boolean) => paper
    ? `min-h-11 min-w-11 rounded-full border-[1.5px] border-[#1C1B19] px-[18px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19] ${on ? "bg-[#1C1B19] text-[#F3EFE4]" : "bg-transparent text-[#1C1B19]"}`
    : `min-h-11 min-w-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${on ? "border-accent bg-accent text-canvas" : "border-neutral-4 text-text-primary"}`;
  const pick = (n: number | null) => { setCustom(false); setError(""); onValid?.(true); onChange(n); if (n !== null) setText(String(n)); };
  function check(raw: string) {
    setText(raw);
    const n = Number(raw);
    const ok = raw.trim() !== "" && Number.isInteger(n) && n >= WEEKLY.min && n <= WEEKLY.max;
    setError(ok ? "" : `Enter a whole number from ${WEEKLY.min} to ${WEEKLY.max}.`);
    onValid?.(ok);
    if (ok) onChange(n);
  }
  return (
    <div role="group" aria-labelledby={`${id}-l`}>
      <div id={`${id}-l`} className={paper ? "text-[0.9375rem]" : "text-sm font-medium"}>{label}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!custom && value === null} className={chip(!custom && value === null)} onClick={() => pick(null)}>No target</button>
        {PRESETS.map((n) => <button key={n} type="button" aria-pressed={!custom && value === n} className={chip(!custom && value === n)} onClick={() => pick(n)}>{n}</button>)}
        <button type="button" aria-pressed={custom} className={chip(custom)} onClick={() => { setCustom(true); if (value === null) setText(""); }}>Custom</button>
        {custom && (
          <span className="inline-flex items-center gap-2">
            <label htmlFor={`${id}-n`} className="sr-only">{label}, a number from {WEEKLY.min} to {WEEKLY.max}</label>
            <input id={`${id}-n`} type="number" inputMode="numeric" min={WEEKLY.min} max={WEEKLY.max} step={1} value={text} aria-invalid={error ? true : undefined} aria-describedby={`${id}-h`} onChange={(e) => check(e.target.value)}
              className={paper ? "min-h-11 w-24 rounded-lg border border-[#8C8676] bg-transparent px-3 text-base text-[#1C1B19]" : "min-h-11 w-24 rounded-lg border border-border bg-black px-3 text-base text-text-primary"} />
          </span>
        )}
      </div>
      <p id={`${id}-h`} className={`mt-1 text-[0.8125rem] ${paper ? "text-[#4A463E]" : "text-text-secondary"}`}>A target, not a rule. Missing it has no penalty. {WEEKLY.min} to {WEEKLY.max}, or no target.</p>
      <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">{error}</p>
    </div>
  );
}
