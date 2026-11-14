"use client";
import { useId, useState } from "react";
import type { Range } from "./lengths";
import { chipClass } from "./chip";
import { pageInlineField } from "@/components/notebook/fields";

const darkField = "min-h-11 w-24 rounded-lg border border-border bg-black px-3 text-base text-text-primary";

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
  const [focused, setFocused] = useState(false);
  const [seen, setSeen] = useState(value);
  const paper = tone === "paper";
  const chip = (on: boolean) => chipClass(on, paper ? "paper" : "dark");

  // `value` can change from outside (a restored session). Follow it, except while the learner is typing in the field.
  if (value !== seen) {
    setSeen(value);
    if (!focused) {
      setText(String(value));
      if (!presets.includes(value)) setCustom(true);
      setError("");
    }
  }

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
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              onChange={(e) => check(e.target.value)} className={paper ? pageInlineField : darkField} />
            <span aria-hidden="true" className={paper ? "text-sm text-[var(--ink-soft)]" : "text-sm text-text-secondary"}>{unit}</span>
          </span>
        )}
      </div>
      <p id={`${id}-h`} className={`mt-1 text-[0.8125rem] ${paper ? "text-[var(--ink-soft)]" : "text-text-secondary"}`}>{range.min} to {range.max} {unit === "min" ? "minutes" : unit}.</p>
      <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">{error}</p>
    </div>
  );
}
