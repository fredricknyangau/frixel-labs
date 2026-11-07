"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Paper, Eyebrow, HandTitle } from "./paper";
import { apiSend } from "./study-api";
import type { Prefs } from "./types";

const LEVELS = [["new_to_tech", "New to tech"], ["some_experience", "I have written some code"], ["working_developer", "I work as a developer"]] as const;

/** First-login onboarding (doc 11 Part 6). Idempotent on the server; every answer can be changed later. */
export function OnboardingForm({ initial }: { initial: Prefs }) {
  const router = useRouter();
  const [level, setLevel] = useState<Prefs["experienceLevel"]>(initial.experienceLevel);
  const [plain, setPlain] = useState<boolean | null>(initial.onboardingCompleted ? initial.plainReading : null);
  const [focus, setFocus] = useState<12 | 25 | 50>(initial.focusMinutes);
  const [target, setTarget] = useState(initial.weeklySessionTarget);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!level || plain === null) { setError("Please answer the first two questions."); return; }
    setBusy(true); setError("");
    const r = await apiSend<{ startHere: boolean }>("POST", "/academy/me/onboarding", { plainReading: plain, focusMinutes: focus, weeklySessionTarget: target, experienceLevel: level });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Could not save. Try again."); return; }
    router.push(r.data.startHere ? "/learn/start" : "/learn"); router.refresh();
  }
  const q = "mb-2 mt-6 text-sm font-semibold";
  return (
    <Paper as="div" className="mx-auto max-w-3xl">
      <Eyebrow>WELCOME · ABOUT A MINUTE</Eyebrow>
      <HandTitle>Set up your notebook</HandTitle>
      <form onSubmit={save} noValidate>
        <fieldset><legend className={q}>How much have you built with code?</legend>
          <div className="flex flex-wrap gap-2">{LEVELS.map(([v, l]) => <button key={v} type="button" className="chip" aria-pressed={level === v} onClick={() => setLevel(v)}>{l}</button>)}</div></fieldset>
        <fieldset><legend className={q}>Is handwriting hard for you to read?</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip" aria-pressed={plain === true} onClick={() => setPlain(true)}>Yes, use plain text</button>
            <button type="button" className="chip" aria-pressed={plain === false} onClick={() => setPlain(false)}>No, handwriting is fine</button>
          </div>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-soft)" }}>You can switch this on any lesson. Plain reading uses a standard font and no paper texture.</p></fieldset>
        <fieldset><legend className={q}>How long do you like to focus before a break?</legend>
          <div className="flex flex-wrap gap-2">{([12, 25, 50] as const).map((m) => <button key={m} type="button" className="chip chip-lime" aria-pressed={focus === m} onClick={() => setFocus(m)}>{m} min</button>)}</div></fieldset>
        <div><label htmlFor="target" className={`${q} block`}>Study sessions you would like per week</label>
          <input id="target" type="number" min={1} max={14} value={target} onChange={(e) => setTarget(Math.min(14, Math.max(1, Number(e.target.value) || 1)))} className="min-h-11 w-24 rounded-lg border px-3" style={{ borderColor: "var(--ink-soft)", background: "transparent", color: "var(--ink)" }} />
          <p className="mt-2 text-sm" style={{ color: "var(--ink-soft)" }}>A target, not a rule. Missing it has no penalty.</p></div>
        <div role="alert">{error && <p className="mt-4 font-semibold note-red">{error}</p>}</div>
        <button type="submit" className="btn-pill btn-lime mt-6" disabled={busy}>{busy ? "Saving…" : level === "new_to_tech" ? "Save and open Start here →" : "Save and open my dashboard →"}</button>
      </form>
    </Paper>
  );
}
