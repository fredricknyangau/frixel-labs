"use client";
import { useId, useState } from "react";
import type { Range } from "./lengths";

const field = "min-h-11 w-24 rounded-lg border border-border bg-black px-3 text-base text-text-primary";

/**
 * Presets as chips plus a "Custom" whole-minute input, with the allowed range shown (ADR-0024). Used by onboarding, the
 * profile, the timer and the plan step. `value` is always a valid number: while the learner types something out of range
 * the control keeps the last valid value, shows the problem inline, and `onValid(false)` lets the form block saving.
 * Tone-neutral: it takes the surrounding palette through `tone` ("dark" for the app, "paper" for the notebook sheet).
 */
export function DurationControl({ label, value, onChange, range, unit = "min", tone = "dark", onValid }: {
  label: string; value: number; onChange: (n: number) => void; range: Range; unit?: string; tone?: "dark" | "paper"; onValid?: (ok: boolean) => void;
}) {
  const id = useId();
  const presets = range.presets ?? [];
  const isPreset = presets.includes(value);
  const [custom, setCustom] = useState(!isPreset);
  const [text, setText] = useState(String(value));
  const [error, setError] = useState("");
  const paper = tone === "paper";
  const chip = (on: boolean) => paper
    ? `min-h-11 min-w-11 rounded-full border-[1.5px] border-[#1C1B19] px-[18px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B19] ${on ? "bg-[#1C1B19] text-[#F3EFE4]" : "bg-transparent text-[#1C1B19]"}`
    : `min-h-11 min-w-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${on ? "border-accent bg-accent text-canvas" : "border-neutral-4 text-text-primary"}`;

  function check(raw: string) {
    setText(raw);
    const n = Number(raw);
    const ok = raw.trim() !== "" && Number.isInteger(n) && n >= range.min && n <= range.max;
    setError(ok ? "" : `Enter a whole number from ${range.min} to ${range.max}.`);
    onValid?.(ok);
    if (ok) onChange(n);
  }
  return (
    <div role="group" aria-labelledby={`${id}-l`}>
      <div id={`${id}-l`} className={paper ? "text-[0.9375rem]" : "text-sm font-medium"}>{label}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {presets.map((m) => (
          <button key={m} type="button" aria-pressed={!custom && value === m} className={chip(!custom && value === m)}
            onClick={() => { setCustom(false); setError(""); onValid?.(true); onChange(m); setText(String(m)); }}>{m} {unit}</button>
        ))}
        <button type="button" aria-pressed={custom} className={chip(custom)} onClick={() => { setCustom(true); setText(String(value)); }}>Custom</button>
        {custom && (
          <span className="inline-flex items-center gap-2">
            <label htmlFor={`${id}-n`} className="sr-only">{label}, in {unit === "min" ? "minutes" : unit}</label>
            <input id={`${id}-n`} type="number" inputMode="numeric" min={range.min} max={range.max} step={1} value={text} aria-invalid={error ? true : undefined} aria-describedby={`${id}-h`}
              onChange={(e) => check(e.target.value)} className={paper ? `${field} border-[#8C8676] bg-transparent text-[#1C1B19]` : field} />
            <span aria-hidden="true" className={paper ? "text-sm text-[#4A463E]" : "text-sm text-text-secondary"}>{unit}</span>
          </span>
        )}
      </div>
      <p id={`${id}-h`} className={`mt-1 text-[0.8125rem] ${paper ? "text-[#4A463E]" : "text-text-secondary"}`}>{range.min} to {range.max} {unit === "min" ? "minutes" : unit}.</p>
      <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">{error}</p>
    </div>
  );
}
