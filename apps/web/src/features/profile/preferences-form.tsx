"use client";
import { useMemo, useState } from "react";
import { DurationControl } from "@/features/study/duration-control";
import { BREAK, FOCUS } from "@/features/study/lengths";
import { apiSend } from "@/features/study/study-api";
import { TargetControl } from "@/features/study/target-control";
import type { Method, Prefs } from "@/features/study/types";
import { fieldErrors, type FieldErrors } from "@/lib/field-errors";
import { Field, input, primaryBtn, secondaryBtn, SaveStatus } from "./ui";

const zones = (): string[] => { try { return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone"); } catch { return ["Africa/Nairobi", "UTC"]; } };
const browserZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } };

/** Section 2: lengths, default method, weekly target, reading options and time zone. One Save. */
export function PreferencesForm({ prefs, methods, timeZone }: { prefs: Prefs; methods: Method[]; timeZone: string }) {
  const [focus, setFocus] = useState(prefs.focusMinutes);
  const [brk, setBrk] = useState(prefs.breakMinutes);
  const [target, setTarget] = useState<number | null>(prefs.weeklySessionTarget);
  const [method, setMethod] = useState(prefs.defaultMethod ?? "");
  const [plain, setPlain] = useState(prefs.plainReading);
  const [theme, setTheme] = useState(prefs.paperTheme);
  const [aloud, setAloud] = useState(prefs.readAloudCode);
  const [zone, setZone] = useState(timeZone);
  const [valid, setValid] = useState({ focus: true, brk: true, target: true });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const options = useMemo(() => zones(), []);
  const here = browserZone();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(""); setFailure(""); setErrors({});
    if (!valid.focus || !valid.brk || !valid.target) { setFailure("Check the lengths and target you entered."); return; }
    setSaving(true);
    const merged: FieldErrors = {}; let failed = "";
    const a = await apiSend("PATCH", "/academy/me/preferences", { focusMinutes: focus, breakMinutes: brk, weeklySessionTarget: target, defaultMethodSlug: method || null, plainReading: plain, paperTheme: theme, readAloudCode: aloud });
    if (!a.ok) { if (a.status === 400) Object.assign(merged, fieldErrors(a.details)); else failed = a.message ?? "Could not save your preferences."; }
    const z = await apiSend("PATCH", "/academy/me/profile", { timeZone: zone });
    if (!z.ok) { if (z.status === 400) Object.assign(merged, fieldErrors(z.details)); else failed = failed || (z.message ?? "Could not save your time zone."); }
    setSaving(false); setErrors(merged);
    if (Object.keys(merged).length > 0) setFailure("Check the fields marked above.");
    else if (failed) setFailure(failed);
    else setMessage("Saved. New lengths apply to your next focus block.");
  }
  const chk = "flex min-h-11 items-center gap-3 text-sm";
  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-6">
      <DurationControl label="Focus block length" value={focus} onChange={setFocus} range={FOCUS} onValid={(ok) => setValid((v) => ({ ...v, focus: ok }))} />
      <DurationControl label="Break length" value={brk} onChange={setBrk} range={BREAK} onValid={(ok) => setValid((v) => ({ ...v, brk: ok }))} />
      <TargetControl value={target} onChange={setTarget} onValid={(ok) => setValid((v) => ({ ...v, target: ok }))} />
      <Field id="pf-method" label="Default study method" error={errors.defaultMethodSlug}>
        <select id="pf-method" aria-describedby="pf-method-err" className={input} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">No default</option>
          {methods.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
        </select>
      </Field>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">Reading</legend>
        <label className={chk}><input type="checkbox" className="size-5 accent-[#C6F115]" checked={plain} onChange={(e) => setPlain(e.target.checked)} />Plain reading (standard font, no paper texture)</label>
        <label className={chk}><input type="checkbox" className="size-5 accent-[#C6F115]" checked={aloud} onChange={(e) => setAloud(e.target.checked)} />Read code blocks aloud too</label>
        <div role="group" aria-label="Paper theme" className="mt-1 flex flex-wrap gap-2">
          {(["cream", "graph"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)} className={`min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${theme === t ? "border-accent bg-accent text-canvas" : "border-neutral-4"}`}>{t === "cream" ? "Cream paper" : "Graph paper"}</button>
          ))}
        </div>
      </fieldset>
      <Field id="pf-zone" label="Time zone" error={errors.timeZone} hint="Your week starts on Monday in this zone. Start typing a city to search.">
        <input id="pf-zone" list="pf-zones" aria-describedby="pf-zone-hint pf-zone-err" aria-invalid={errors.timeZone ? true : undefined} className={input} value={zone} autoComplete="off" onChange={(e) => setZone(e.target.value)} />
        <datalist id="pf-zones">{options.map((z) => <option key={z} value={z} />)}</datalist>
      </Field>
      {here && here !== zone && <div><button type="button" className={secondaryBtn} onClick={() => setZone(here)}>Use my browser’s zone ({here})</button></div>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={primaryBtn} disabled={saving}>Save preferences</button>
        <SaveStatus saving={saving} message={message} error={failure} />
      </div>
    </form>
  );
}
